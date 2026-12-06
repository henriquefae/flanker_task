"""Analyze trial CSVs without reading a participant identity file.

Run from the repository root with ``python -m analysis.analyze --help``.
The statistical rules in config.json record the user's pre-collection approval.
"""
from __future__ import annotations

import argparse
import csv
import hashlib
import json
import math
from dataclasses import asdict, dataclass
from pathlib import Path
from typing import Any

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
from scipy import stats


ROOT = Path(__file__).resolve().parents[1]
PUBLIC_ROOT = ROOT / "site"
COLUMNS = (
    "participant_id", "protocol_version", "language", "session_kind",
    "input_method", "phase", "block", "trial_index", "stimulus",
    "target_direction", "congruency", "correct_response", "response",
    "correct", "rt_ms", "omission", "interrupted", "interruption_reason",
    "interruption_stage", "stimulus_presented", "fixation_actual_ms",
)
PATTERNS = {
    ">>>>>": ("right", "congruent", "j"),
    "<<<<<": ("left", "congruent", "f"),
    "<<><<": ("right", "incongruent", "j"),
    ">><>>": ("left", "incongruent", "f"),
}
CONDITIONS = ("congruent", "incongruent")
GROUP_KEYS = ["protocol_version", "input_method", "session_kind"]


class DataValidationError(ValueError):
    """The input cannot safely be treated as canonical trial data."""


@dataclass(frozen=True)
class Rules:
    status: str = "approved_pre_collection_2026-12-06"
    rt_min_ms: float = 200
    rt_max_ms: float = 1500
    expected_experiment_trials: int = 96
    blocks: int = 4
    trials_per_block: int = 24
    repetitions_per_pattern_per_block: int = 6
    minimum_correct_rt_per_condition: int = 12
    confidence_level: float = 0.95

    def __post_init__(self) -> None:
        if not (0 <= self.rt_min_ms < self.rt_max_ms):
            raise ValueError("Invalid RT bounds.")
        integer_fields = (
            self.expected_experiment_trials, self.blocks, self.trials_per_block,
            self.repetitions_per_pattern_per_block,
            self.minimum_correct_rt_per_condition,
        )
        if any(isinstance(v, bool) or not isinstance(v, int) or v <= 0 for v in integer_fields):
            raise ValueError("Trial counts must be positive integers.")
        if self.blocks * self.trials_per_block != self.expected_experiment_trials:
            raise ValueError("The planned block sizes do not sum to the session size.")
        if self.repetitions_per_pattern_per_block * 4 != self.trials_per_block:
            raise ValueError("The planned pattern counts do not sum to the block size.")
        if not (0 < self.confidence_level < 1):
            raise ValueError("Invalid confidence level.")


def load_rules(path: Path) -> Rules:
    return Rules(**json.loads(path.read_text(encoding="utf-8-sig")))


def _boolean(value: str, column: str) -> bool:
    normalized = value.strip().lower()
    if normalized in ("true", "1"):
        return True
    if normalized in ("false", "0"):
        return False
    raise DataValidationError(f"Invalid boolean in column {column}.")


def _number(value: str, column: str, *, integer: bool = False) -> float | int | None:
    if value.strip() == "":
        return None
    try:
        result = float(value)
    except ValueError as exc:
        raise DataValidationError(f"Invalid number in column {column}.") from exc
    if not math.isfinite(result) or result < 0 or (integer and not result.is_integer()):
        raise DataValidationError(f"Invalid nonnegative number in column {column}.")
    return int(result) if integer else result


def _within(path: Path, parent: Path) -> bool:
    return path == parent or parent in path.parents


def validate_private_paths(input_path: Path, output_path: Path) -> tuple[Path, Path]:
    source, destination = input_path.resolve(), output_path.resolve()
    if _within(source, PUBLIC_ROOT.resolve()) or _within(destination, PUBLIC_ROOT.resolve()):
        raise DataValidationError("Input and output must be outside the public site/ directory.")
    if source == destination:
        raise DataValidationError("Input and output must be different locations.")
    return source, destination


def load_trials(source: Path, kind: str) -> pd.DataFrame:
    """Inspect headers before reading any row; identity exports are rejected.

    Files in a directory are read nonrecursively. Mixed kinds, duplicate files,
    duplicate planned trials, and inconsistent response mappings are errors.
    Error messages never contain row values or names of input files.
    """
    if kind not in {"pilot", "main", "synthetic"}:
        raise DataValidationError("Choose pilot, main, or synthetic explicitly.")
    if not source.exists():
        raise DataValidationError("Input location does not exist.")
    files = sorted(source.glob("*.csv")) if source.is_dir() else [source]
    rows: list[dict[str, Any]] = []
    file_hashes: set[str] = set()
    for path in files:
        with path.open("r", encoding="utf-8-sig", newline="") as handle:
            reader = csv.DictReader(handle)
            header = reader.fieldnames or []
            if len(header) != len(set(header)) or set(header) != set(COLUMNS):
                raise DataValidationError(
                    "CSV header is not the exact trial-data allowlist. "
                    "Identity/demography files and unknown columns are not accepted."
                )
            digest = hashlib.sha256(path.read_bytes()).hexdigest()
            if digest in file_hashes:
                raise DataValidationError("Duplicate input file detected.")
            file_hashes.add(digest)
            for raw in reader:
                if None in raw or any(value is None for value in raw.values()):
                    raise DataValidationError("Malformed CSV row.")
                row: dict[str, Any] = dict(raw)
                if not row["participant_id"] or len(row["participant_id"]) > 100:
                    raise DataValidationError("Missing or invalid participant identifier.")
                if not row["protocol_version"] or len(row["protocol_version"]) > 100:
                    raise DataValidationError("Missing or invalid protocol version.")
                if row["language"] not in {"pt-BR", "fr", "en"}:
                    raise DataValidationError("Unsupported language identifier.")
                if row["session_kind"] != kind:
                    raise DataValidationError("Input contains a session kind different from --kind.")
                if row["input_method"] not in {"keyboard", "touch", "mouse-preview"}:
                    raise DataValidationError("Unsupported input method.")
                if kind == "main" and row["input_method"] != "touch":
                    raise DataValidationError("The approved main collection requires touch input.")
                if row["input_method"] == "mouse-preview" and kind != "pilot":
                    raise DataValidationError("Mouse preview data are allowed only as pilot sessions.")
                if row["phase"] not in {"practice", "experiment"}:
                    raise DataValidationError("Unsupported phase.")
                expected = PATTERNS.get(row["stimulus"])
                if expected is None:
                    raise DataValidationError("Unrecognized arrow pattern.")
                row["correct_response"] = row["correct_response"].lower()
                row["response"] = row["response"].lower()
                actual = (row["target_direction"], row["congruency"], row["correct_response"])
                if actual != expected:
                    raise DataValidationError("Stimulus, target, congruency, and correct response disagree.")
                if row["response"] not in {"", "f", "j"}:
                    raise DataValidationError("Response must be f, j, or empty.")
                for column in ("omission", "interrupted", "stimulus_presented"):
                    row[column] = _boolean(row[column], column)
                # The experiment leaves accuracy undefined when focus is lost
                # before a response. These rows are excluded, never scored as
                # errors; False is used only as an internal filtering value.
                if not row["correct"].strip() and row["interrupted"] and not row["response"]:
                    row["correct"] = False
                else:
                    row["correct"] = _boolean(row["correct"], "correct")
                for column in ("block", "trial_index"):
                    row[column] = _number(row[column], column, integer=True)
                    if row[column] is None:
                        raise DataValidationError("Missing planned trial index.")
                for column in ("rt_ms", "fixation_actual_ms"):
                    row[column] = _number(row[column], column)
                has_response = bool(row["response"])
                if has_response != (row["rt_ms"] is not None):
                    raise DataValidationError("Response and RT presence disagree.")
                if row["correct"] != (has_response and row["response"] == row["correct_response"]):
                    raise DataValidationError("Stored accuracy does not match the first response.")
                if row["omission"] and has_response:
                    raise DataValidationError("An omission cannot also have a response.")
                if not row["interrupted"] and not row["stimulus_presented"]:
                    raise DataValidationError("An unpresented trial must be marked interrupted.")
                if not row["interrupted"] and not has_response and not row["omission"]:
                    raise DataValidationError("An unanswered uninterrupted trial must be an omission.")
                rows.append(row)
    frame = pd.DataFrame(rows, columns=COLUMNS)
    if not frame.empty:
        keys = ["participant_id", *GROUP_KEYS, "phase", "block", "trial_index"]
        if frame.duplicated(keys).any():
            raise DataValidationError("Duplicate planned trial detected; do not combine re-exports.")
        consistency = frame.groupby("participant_id", sort=False)[GROUP_KEYS].nunique()
        if (consistency > 1).any().any():
            raise DataValidationError("A participant identifier spans protocols, methods, or kinds.")
        experimental = frame.loc[frame.phase == "experiment"]
        if (experimental.groupby("participant_id").language.nunique() > 1).any():
            raise DataValidationError("Language changed during the experimental phase.")
    return frame


def estimate(values: list[float], confidence: float, *, test: bool = False) -> dict[str, Any]:
    array = np.asarray([v for v in values if v is not None and math.isfinite(v)], dtype=float)
    result: dict[str, Any] = {
        "n": int(array.size), "mean": None, "sd": None,
        "ci_low": None, "ci_high": None, "status": "insufficient_participants",
    }
    if test:
        result.update({"t": None, "df": None, "p_two_sided": None})
    if not array.size:
        return result
    result["mean"] = float(array.mean())
    if array.size < 2:
        return result
    sd = float(array.std(ddof=1))
    sem = sd / math.sqrt(array.size)
    margin = float(stats.t.ppf((1 + confidence) / 2, array.size - 1) * sem)
    result.update({"sd": sd, "ci_low": result["mean"] - margin,
                   "ci_high": result["mean"] + margin, "status": "estimated"})
    if test:
        result["df"] = int(array.size - 1)
        if sd == 0:
            result["status"] = "constant_differences_no_finite_t_test"
        else:
            statistic, pvalue = stats.ttest_1samp(array, popmean=0, alternative="two-sided")
            result.update({"t": float(statistic), "p_two_sided": float(pvalue)})
    return result


def analyze_group(frame: pd.DataFrame, rules: Rules) -> tuple[list[dict], list[dict], dict]:
    quality: list[dict] = []
    summaries: list[dict] = []
    group = {key: str(frame.iloc[0][key]) for key in GROUP_KEYS}
    for participant_id, participant in frame.groupby("participant_id", sort=True):
        experimental = participant.loc[participant.phase == "experiment"].copy()
        complete = len(experimental) == rules.expected_experiment_trials
        balanced = complete
        for block in range(1, rules.blocks + 1):
            block_rows = experimental.loc[experimental.block == block]
            counts = block_rows.stimulus.value_counts()
            balanced = balanced and len(block_rows) == rules.trials_per_block and all(
                counts.get(pattern, 0) == rules.repetitions_per_pattern_per_block for pattern in PATTERNS
            )
        clean = experimental.loc[(~experimental.interrupted) & experimental.stimulus_presented]
        answered = clean.response != ""
        rt_in_range = clean.rt_ms.between(rules.rt_min_ms, rules.rt_max_ms, inclusive="both")
        valid_rt = clean.loc[answered & clean.correct & rt_in_range]
        counts = {condition: int((valid_rt.congruency == condition).sum()) for condition in CONDITIONS}
        sufficient = all(count >= rules.minimum_correct_rt_per_condition for count in counts.values())
        eligible = complete and balanced and sufficient
        reasons = []
        if not complete:
            reasons.append("incomplete_experimental_session")
        if not balanced:
            reasons.append("unbalanced_or_invalid_planned_blocks")
        if not sufficient:
            reasons.append("insufficient_correct_rt_per_condition")
        quality.append({
            "participant_id": participant_id, **group,
            "practice_trials": int((participant.phase == "practice").sum()),
            "experimental_trials": len(experimental), "complete": complete,
            "balanced": balanced, "interrupted_trials": int(experimental.interrupted.sum()),
            "valid_rt_congruent": counts["congruent"],
            "valid_rt_incongruent": counts["incongruent"],
            "eligible_primary": eligible, "exclusion_reasons": ";".join(reasons),
        })
        for condition in CONDITIONS:
            condition_clean = clean.loc[clean.congruency == condition]
            condition_answered = condition_clean.loc[
                (condition_clean.response != "")
                & condition_clean.rt_ms.between(rules.rt_min_ms, rules.rt_max_ms, inclusive="both")
            ]
            condition_valid = valid_rt.loc[valid_rt.congruency == condition]
            n_clean = len(condition_clean)
            n_answered = len(condition_answered)
            errors = int((~condition_answered.correct).sum())
            omissions = int(condition_clean.omission.sum())
            anticipations = int(((condition_clean.response != "") & (condition_clean.rt_ms < rules.rt_min_ms)).sum())
            summaries.append({
                "participant_id": participant_id, **group, "congruency": condition,
                "eligible_primary": eligible, "complete": complete,
                "mean_correct_rt_ms": float(condition_valid.rt_ms.mean()) if len(condition_valid) else None,
                "correct_rt_n": len(condition_valid), "clean_presented_n": n_clean,
                "eligible_responses_n": n_answered, "errors_n": errors,
                "error_rate_responded": errors / n_answered if n_answered else None,
                "omissions_n": omissions, "omission_rate": omissions / n_clean if n_clean else None,
                "anticipations_n": anticipations,
                "anticipation_rate": anticipations / n_clean if n_clean else None,
            })
    summary_frame = pd.DataFrame(summaries)
    paired: list[dict] = []
    for participant_id, pair in summary_frame.loc[summary_frame.eligible_primary].groupby("participant_id"):
        by_condition = pair.set_index("congruency")
        left, right = by_condition.loc["congruent"], by_condition.loc["incongruent"]
        item = {"participant_id": participant_id, **group}
        for column, output_column in (
            ("mean_correct_rt_ms", "rt_difference_ms"),
            ("error_rate_responded", "error_difference_proportion"),
            ("omission_rate", "omission_difference_proportion"),
        ):
            item[output_column] = float(right[column] - left[column]) if pd.notna(left[column]) and pd.notna(right[column]) else None
        paired.append(item)
    group_summary = {
        **group, "participants_observed": len(quality),
        "participants_complete": sum(row["complete"] for row in quality),
        "participants_eligible_primary": len(paired),
        "confidence_level": rules.confidence_level,
        "congruent_rt_ms": estimate([row["mean_correct_rt_ms"] for row in summaries if row["eligible_primary"] and row["congruency"] == "congruent"], rules.confidence_level),
        "incongruent_rt_ms": estimate([row["mean_correct_rt_ms"] for row in summaries if row["eligible_primary"] and row["congruency"] == "incongruent"], rules.confidence_level),
        "rt_difference_ms": estimate([row["rt_difference_ms"] for row in paired], rules.confidence_level, test=True),
        "error_difference_proportion": estimate([row["error_difference_proportion"] for row in paired], rules.confidence_level),
        "omission_difference_proportion": estimate([row["omission_difference_proportion"] for row in paired], rules.confidence_level),
        "paired_differences": paired,
        "condition_rates": {
            condition: {
                metric: estimate(
                    [row[metric] for row in summaries if row["eligible_primary"] and row["congruency"] == condition],
                    rules.confidence_level,
                )
                for metric in ("error_rate_responded", "omission_rate", "anticipation_rate")
            }
            for condition in CONDITIONS
        },
        "rate_denominators": {
            "error_rate_responded": "Incorrect / uninterrupted presented responses within the RT bounds",
            "omission_rate": "Omissions / uninterrupted presented experimental trials",
            "anticipation_rate": "Responses below the lower RT bound / uninterrupted presented experimental trials",
        },
    }
    return quality, summaries, group_summary


def _figure(summaries: list[dict], group: dict, output: Path, label: str) -> None:
    frame = pd.DataFrame(summaries)
    selected = frame.loc[frame.eligible_primary]
    fig, axes = plt.subplots(1, 3, figsize=(12, 4), layout="constrained")
    axes[0].set_title("Temps de réaction correct")
    for _, pair in selected.groupby("participant_id"):
        means = pair.set_index("congruency").loc[list(CONDITIONS), "mean_correct_rt_ms"]
        axes[0].plot([0, 1], means, "o-", alpha=0.65, color="#305a78", linewidth=1)
    axes[0].set_xticks([0, 1], ["Congruent", "Incongruent"])
    axes[0].set_ylabel("Moyenne individuelle (ms)")
    differences = group["paired_differences"]
    axes[1].set_title("Différences individuelles")
    axes[1].axhline(0, color="#999999", linewidth=1)
    axes[1].scatter(range(1, len(differences) + 1), [r["rt_difference_ms"] for r in differences], color="#305a78")
    axes[1].set_xlabel("Participant (ordre anonyme)")
    axes[1].set_ylabel("Incongruent − congruent (ms)")
    effect = group["rt_difference_ms"]
    if effect["ci_low"] is not None:
        position = len(differences) + 2
        axes[1].errorbar(position, effect["mean"], yerr=[[effect["mean"] - effect["ci_low"]], [effect["ci_high"] - effect["mean"]]], fmt="s", color="#a3572c", capsize=4)
        axes[1].annotate(f"Moyenne + IC {group['confidence_level'] * 100:g} %", (position, effect["mean"]), xytext=(0, 9), textcoords="offset points", ha="center", fontsize=8)
    axes[2].set_title("Erreurs et omissions")
    for condition_index, condition in enumerate(CONDITIONS):
        condition_rows = selected.loc[selected.congruency == condition]
        for metric_index, metric in enumerate(["error_rate_responded", "omission_rate"]):
            values = condition_rows[metric].dropna() * 100
            x = metric_index * 3 + condition_index
            axes[2].scatter([x] * len(values), values, alpha=.65, color=["#305a78", "#a3572c"][condition_index])
    axes[2].set_xticks([0, 1, 3, 4], ["Erreur C", "Erreur I", "Omission C", "Omission I"], rotation=20)
    axes[2].set_ylabel("Taux individuel (%)")
    axes[2].set_ylim(-2, 102)
    prefix = "DONNÉES SYNTHÉTIQUES — " if group["session_kind"] == "synthetic" else ("PILOTE — " if group["session_kind"] == "pilot" else "")
    fig.suptitle(f"{prefix}{group['protocol_version']} · {group['input_method']} · n={len(differences)}")
    if not len(selected):
        axes[0].text(.5, .5, "Aucun participant éligible", ha="center", transform=axes[0].transAxes)
    fig.savefig(output / f"{label}_figures.png", dpi=160)
    plt.close(fig)


def _display(value: Any, decimals: int = 2) -> str:
    return "en attente" if value is None else f"{value:.{decimals}f}"


def run_analysis(source: Path, output: Path, kind: str, rules: Rules) -> dict:
    source, output = validate_private_paths(source, output)
    frame = load_trials(source, kind)
    output.mkdir(parents=True, exist_ok=True)
    result: dict[str, Any] = {
        "data_kind": kind, "rules": asdict(rules), "groups": [],
        "status": "pending_no_data" if frame.empty else "analyzed",
        "analysis_unit": "participant; equal weighting; no pooling of trials as independent people",
        "comparison": "incongruent minus congruent; two-sided paired t-test for primary RT",
    }
    all_quality: list[dict] = []
    all_summaries: list[dict] = []
    ci_label = f"IC {rules.confidence_level * 100:g} %"
    lines = ["# Analyse Flanker", "", f"Type de session : **{kind}**.", "",
             f"Statut des règles : **{rules.status}**.", "",
             "Les comparaisons sont effectuées au sein de chaque participant. Les versions du protocole et les modalités ne sont jamais regroupées.", ""]
    if kind == "synthetic":
        lines += ["**DONNÉES SYNTHÉTIQUES : vérification du fonctionnement ; aucun résultat de participants réels.**", ""]
    if kind == "pilot":
        lines += ["**PILOTE : ces données sont analysées séparément et exclues de la collecte principale.**", ""]
    if frame.empty:
        lines += ["Résultats réels en attente : aucun CSV d'essais trouvé. Aucune conclusion n'a été calculée.", ""]
    for index, (_, group_frame) in enumerate(frame.groupby(GROUP_KEYS, sort=True), start=1):
        quality, summaries, group = analyze_group(group_frame, rules)
        label = f"group_{index:02d}"
        group["figure"] = f"{label}_figures.png"
        all_quality.extend(quality)
        all_summaries.extend(summaries)
        result["groups"].append(group)
        _figure(summaries, group, output, label)
        effect = group["rt_difference_ms"]
        rates = group["condition_rates"]
        def percent(condition: str, metric: str) -> str:
            value = rates[condition][metric]["mean"]
            return _display(None if value is None else value * 100)
        lines += [f"## Groupe {index} : {group['protocol_version']} / {group['input_method']}", "",
                  f"Participants observés : {group['participants_observed']} ; sessions complètes : {group['participants_complete']} ; éligibles pour le TR : {group['participants_eligible_primary']}.", "",
                  f"Différence moyenne incongruent − congruent : **{_display(effect['mean'])} ms** ; {ci_label} [{_display(effect['ci_low'])}, {_display(effect['ci_high'])}].", "",
                  f"Test t apparié bilatéral : t = {_display(effect['t'])} ; ddl = {_display(effect['df'], 0)} ; p = {_display(effect['p_two_sided'], 4)}. Statut : {effect['status']}.", "",
                  f"Taux d'erreur moyens (pondération égale des participants) : congruent {percent('congruent', 'error_rate_responded')} % ; incongruent {percent('incongruent', 'error_rate_responded')} %. Taux d'omission : congruent {percent('congruent', 'omission_rate')} % ; incongruent {percent('incongruent', 'omission_rate')} %.", "",
                  "L'intervalle t et le test reposent sur les différences individuelles et leurs hypothèses. Un petit échantillon produit des estimations imprécises ; p ≥ 0,05 ne démontre pas l'absence d'effet.", "",
                  f"![Figures du groupe]({label}_figures.png)", ""]
    lines += ["## Règles appliquées", "",
              f"Entraînement exclu. TR : réponses correctes, sans interruption, entre {rules.rt_min_ms:g} et {rules.rt_max_ms:g} ms, bornes incluses. Aucun filtre supplémentaire choisi d'après les résultats.", "",
              f"Éligibilité : {rules.expected_experiment_trials} essais planifiés (y compris les essais interrompus), blocs équilibrés et au moins {rules.minimum_correct_rt_per_condition} TR corrects valides par condition. Le minimum est un critère opérationnel approuvé, pas une norme universelle.", "",
              "Erreurs : réponses incorrectes divisées par les réponses éligibles dans les limites de TR. Omissions : absence de réponse divisée par les essais présentés sans interruption. Anticipations et interruptions sont comptées séparément. Ne pas remplacer une omission par un TR de 1 500 ms.", "",
              "Les résumés de groupe et les différences secondaires utilisent les participants éligibles pour le TR principal ; le tableau individuel conserve également les autres cas. Les taux secondaires sont descriptifs, sans tests supplémentaires de significativité.", "",
              "Le fichier d'identité/démographie n'est pas lu. Ces sorties restent privées : ne pas publier les CSV, les identifiants ou les figures individuelles sur GitHub Pages.", "",
              "Référence technique : [SciPy, test t pour échantillons liés](https://docs.scipy.org/doc/scipy/reference/generated/scipy.stats.ttest_rel.html).", ""]
    quality_columns = ["participant_id", *GROUP_KEYS, "practice_trials", "experimental_trials", "complete", "balanced", "interrupted_trials", "valid_rt_congruent", "valid_rt_incongruent", "eligible_primary", "exclusion_reasons"]
    summary_columns = ["participant_id", *GROUP_KEYS, "congruency", "eligible_primary", "complete", "mean_correct_rt_ms", "correct_rt_n", "clean_presented_n", "eligible_responses_n", "errors_n", "error_rate_responded", "omissions_n", "omission_rate", "anticipations_n", "anticipation_rate"]
    pd.DataFrame(all_quality, columns=quality_columns).to_csv(output / "quality.csv", index=False)
    pd.DataFrame(all_summaries, columns=summary_columns).to_csv(output / "participant_conditions.csv", index=False)
    differences = [item for group in result["groups"] for item in group["paired_differences"]]
    pd.DataFrame(differences, columns=["participant_id", *GROUP_KEYS, "rt_difference_ms", "error_difference_proportion", "omission_difference_proportion"]).to_csv(output / "paired_differences.csv", index=False)
    (output / "summary.json").write_text(json.dumps(result, indent=2, ensure_ascii=False, allow_nan=False) + "\n", encoding="utf-8")
    (output / "analysis_report.md").write_text("\n".join(lines), encoding="utf-8")
    return result


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--input", type=Path, required=True, help="Trial CSV or directory outside site/; no identity exports.")
    parser.add_argument("--output", type=Path, required=True, help="Private output directory outside site/.")
    parser.add_argument("--kind", choices=["pilot", "main", "synthetic"], required=True)
    parser.add_argument("--config", type=Path, default=Path(__file__).with_name("config.json"))
    args = parser.parse_args(argv)
    try:
        result = run_analysis(args.input, args.output, args.kind, load_rules(args.config))
    except (DataValidationError, ValueError, OSError) as exc:
        # Never print source filenames, CSV contents, or participant identities.
        if isinstance(exc, (DataValidationError, ValueError)):
            parser.exit(2, f"Analysis rejected: {exc}\n")
        parser.exit(2, "Analysis could not read or write the requested location.\n")
    print(f"Analysis status: {result['status']}; separate groups: {len(result['groups'])}.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
