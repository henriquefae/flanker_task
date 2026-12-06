"""Meaningful checks of filters, pairing, privacy, and complete synthetic runs."""
from __future__ import annotations

import csv
import json
import math
from pathlib import Path
import tempfile
import unittest

import numpy as np
from scipy import stats

from analysis.analyze import (
    COLUMNS, PATTERNS, PUBLIC_ROOT, DataValidationError, Rules,
    analyze_group, estimate, load_trials, run_analysis, validate_private_paths,
)
from analysis.generate_synthetic import generate


def session(participant="synthetic_test_0001", effect=80, method="touch", version="synthetic-test-v1", kind="synthetic"):
    rows = []
    index = 0
    for phase, blocks, repetitions in [("practice", [0], 3), ("experiment", range(1, 5), 6)]:
        for block in blocks:
            for _ in range(repetitions):
                for pattern, (direction, condition, response) in PATTERNS.items():
                    index += 1
                    rows.append(dict(
                        participant_id=participant, protocol_version=version,
                        language="fr", session_kind=kind, input_method=method,
                        phase=phase, block=block, trial_index=index,
                        stimulus=pattern, target_direction=direction,
                        congruency=condition, correct_response=response,
                        response=response, correct=True,
                        rt_ms=400 + (effect if condition == "incongruent" else 0),
                        omission=False, interrupted=False, interruption_reason="",
                        interruption_stage="", stimulus_presented=True,
                        fixation_actual_ms=500,
                    ))
    return rows


def write_rows(path, rows, columns=COLUMNS):
    with path.open("w", encoding="utf-8", newline="") as handle:
        writer = csv.DictWriter(handle, fieldnames=columns)
        writer.writeheader()
        writer.writerows(rows)


class AnalysisTests(unittest.TestCase):
    def setUp(self):
        self.temporary = tempfile.TemporaryDirectory(prefix="flanker-analysis-test-")
        self.root = Path(self.temporary.name)
        self.input = self.root / "input"
        self.input.mkdir()
        self.output = self.root / "output"

    def tearDown(self):
        self.temporary.cleanup()

    def test_exact_balance_mapping_and_trial_count(self):
        write_rows(self.input / "synthetic.csv", session())
        frame = load_trials(self.input, "synthetic")
        quality, summaries, group = analyze_group(frame, Rules())
        self.assertEqual(len(frame), 108)
        self.assertTrue(quality[0]["balanced"])
        self.assertEqual(quality[0]["practice_trials"], 12)
        self.assertEqual(quality[0]["experimental_trials"], 96)
        self.assertEqual([row["correct_rt_n"] for row in summaries], [48, 48])
        self.assertEqual(group["rt_difference_ms"]["mean"], 80)

    def test_errors_omissions_anticipations_and_interrupted_trials_have_separate_denominators(self):
        rows = session()
        experiment = [r for r in rows if r["phase"] == "experiment"]
        congruent = [r for r in experiment if r["congruency"] == "congruent"]
        congruent[0].update(response="f", correct=False)
        congruent[1].update(response="", correct=False, rt_ms=None, omission=True)
        congruent[2].update(rt_ms=100)
        congruent[3].update(response="", correct=None, rt_ms=None, interrupted=True,
                            interruption_reason="synthetic_blur", interruption_stage="fixation", stimulus_presented=False)
        write_rows(self.input / "synthetic.csv", rows)
        quality, summaries, group = analyze_group(load_trials(self.input, "synthetic"), Rules())
        c = next(r for r in summaries if r["congruency"] == "congruent")
        self.assertTrue(quality[0]["complete"])
        self.assertTrue(quality[0]["eligible_primary"])
        self.assertEqual(quality[0]["interrupted_trials"], 1)
        self.assertEqual(c["clean_presented_n"], 47)
        self.assertEqual(c["eligible_responses_n"], 45)
        self.assertEqual(c["correct_rt_n"], 44)
        self.assertAlmostEqual(c["error_rate_responded"], 1 / 45)
        self.assertAlmostEqual(c["omission_rate"], 1 / 47)
        self.assertAlmostEqual(c["anticipation_rate"], 1 / 47)
        self.assertEqual(group["rt_difference_ms"]["mean"], 80)
        self.assertAlmostEqual(group["condition_rates"]["congruent"]["error_rate_responded"]["mean"], 1 / 45)

    def test_incomplete_or_insufficient_correct_data_are_not_in_primary_group(self):
        incomplete = session("synthetic_incomplete")[:-1]
        insufficient = session("synthetic_insufficient")
        targets = [r for r in insufficient if r["phase"] == "experiment" and r["congruency"] == "incongruent"]
        for row in targets[11:]:
            row.update(response="", correct=False, rt_ms=None, omission=True)
        write_rows(self.input / "a.csv", incomplete)
        write_rows(self.input / "b.csv", insufficient)
        quality, _, group = analyze_group(load_trials(self.input, "synthetic"), Rules())
        self.assertEqual(group["participants_eligible_primary"], 0)
        self.assertEqual(group["rt_difference_ms"]["n"], 0)
        self.assertIn("incomplete_experimental_session", quality[0]["exclusion_reasons"])
        self.assertIn("insufficient_correct_rt_per_condition", quality[1]["exclusion_reasons"])

    def test_paired_statistics_match_calculation_on_people_not_trials(self):
        effects = [15, 20, 33, 40, 48, 51, 65, 75, 80, 95]
        for index, effect in enumerate(effects):
            write_rows(self.input / f"synthetic_{index}.csv", session(f"synthetic_person_{index}", effect=effect))
        result = run_analysis(self.input, self.output, "synthetic", Rules())
        effect = result["groups"][0]["rt_difference_ms"]
        self.assertEqual(effect["n"], 10)
        self.assertAlmostEqual(effect["mean"], float(np.mean(effects)))
        expected = stats.ttest_1samp(effects, popmean=0)
        margin = stats.t.ppf(.975, 9) * np.std(effects, ddof=1) / math.sqrt(10)
        self.assertAlmostEqual(effect["p_two_sided"], expected.pvalue)
        self.assertAlmostEqual(effect["ci_low"], np.mean(effects) - margin)
        self.assertEqual(effect["df"], 9)
        self.assertTrue((self.output / "group_01_figures.png").stat().st_size > 1000)
        json.loads((self.output / "summary.json").read_text(encoding="utf-8"))

    def test_protocols_and_touch_keyboard_are_never_pooled(self):
        for index, (method, version) in enumerate([("touch", "v1"), ("keyboard", "v1"), ("touch", "v2")]):
            write_rows(self.input / f"synthetic_{index}.csv", session(f"synthetic_group_{index}", method=method, version=version))
        result = run_analysis(self.input, self.output, "synthetic", Rules())
        self.assertEqual(len(result["groups"]), 3)
        self.assertTrue(all(g["participants_observed"] == 1 for g in result["groups"]))

    def test_private_identity_columns_rejected_without_exposing_values(self):
        rows = session()
        rows[0]["name"] = "SECRET_IDENTITY_VALUE"
        write_rows(self.input / "synthetic.csv", rows, [*COLUMNS, "name"])
        with self.assertRaises(DataValidationError) as error:
            load_trials(self.input, "synthetic")
        self.assertNotIn("SECRET_IDENTITY_VALUE", str(error.exception))
        self.assertFalse(self.output.exists())

    def test_mixed_session_kind_rejected(self):
        write_rows(self.input / "synthetic.csv", session())
        with self.assertRaises(DataValidationError):
            load_trials(self.input, "main")

    def test_mouse_preview_is_pilot_only_and_main_is_touch_only(self):
        path = self.input / "pilot.csv"
        write_rows(path, session(method="mouse-preview", kind="pilot"))
        self.assertEqual(len(load_trials(self.input, "pilot")), 108)
        write_rows(path, session(method="mouse-preview", kind="main"))
        with self.assertRaises(DataValidationError):
            load_trials(self.input, "main")
        write_rows(path, session(method="keyboard", kind="main"))
        with self.assertRaises(DataValidationError):
            load_trials(self.input, "main")

    def test_language_may_change_before_but_not_during_experiment(self):
        path = self.input / "synthetic.csv"
        rows = session()
        rows[0]["language"] = "pt-BR"
        write_rows(path, rows)
        self.assertEqual(len(load_trials(self.input, "synthetic")), 108)
        rows[-1]["language"] = "en"
        write_rows(path, rows)
        with self.assertRaises(DataValidationError):
            load_trials(self.input, "synthetic")

    def test_incorrect_stimulus_response_mapping_rejected(self):
        rows = session()
        rows[0]["correct_response"] = "f"
        write_rows(self.input / "synthetic.csv", rows)
        with self.assertRaises(DataValidationError):
            load_trials(self.input, "synthetic")

    def test_duplicate_files_and_duplicate_trials_rejected(self):
        rows = session()
        write_rows(self.input / "a.csv", rows)
        write_rows(self.input / "b.csv", rows)
        with self.assertRaises(DataValidationError):
            load_trials(self.input, "synthetic")
        (self.input / "b.csv").unlink()
        write_rows(self.input / "a.csv", rows + [rows[-1]])
        with self.assertRaises(DataValidationError):
            load_trials(self.input, "synthetic")

    def test_public_paths_rejected(self):
        with self.assertRaises(DataValidationError):
            validate_private_paths(PUBLIC_ROOT / "trials", self.output)
        with self.assertRaises(DataValidationError):
            validate_private_paths(self.input, PUBLIC_ROOT / "results")

    def test_empty_input_is_pending_not_a_fabricated_result(self):
        result = run_analysis(self.input, self.output, "main", Rules())
        self.assertEqual(result["status"], "pending_no_data")
        self.assertEqual(result["groups"], [])
        report = (self.output / "analysis_report.md").read_text(encoding="utf-8")
        self.assertIn("Résultats réels en attente", report)

    def test_degenerate_or_single_participant_does_not_invent_test(self):
        self.assertIsNone(estimate([30], .95, test=True)["p_two_sided"])
        self.assertIsNone(estimate([30, 30], .95, test=True)["p_two_sided"])

    def test_synthetic_generation_full_pipeline_and_no_overwrite(self):
        synthetic = self.root / "synthetic"
        files = generate(synthetic, participants=10)
        self.assertEqual(len(files), 10)
        result = run_analysis(synthetic, self.output, "synthetic", Rules())
        self.assertEqual(result["groups"][0]["participants_complete"], 10)
        self.assertEqual(result["groups"][0]["participants_eligible_primary"], 10)
        report = (self.output / "analysis_report.md").read_text(encoding="utf-8")
        self.assertIn("DONNÉES SYNTHÉTIQUES", report)
        with self.assertRaises(DataValidationError):
            generate(synthetic)


if __name__ == "__main__":
    unittest.main()
