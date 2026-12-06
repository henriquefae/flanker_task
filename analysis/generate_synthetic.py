"""Generate clearly marked synthetic CSVs in a separate private directory."""
from __future__ import annotations

import argparse
import csv
from pathlib import Path

import numpy as np

from .analyze import COLUMNS, PATTERNS, DataValidationError, Rules, load_rules, validate_private_paths


def generate(output: Path, participants: int = 10, seed: int = 20261206, rules: Rules | None = None) -> list[Path]:
    rules = rules or Rules()
    output, _ = validate_private_paths(output, output / "_unused_analysis_destination")
    if participants < 1:
        raise ValueError("At least one synthetic participant is required.")
    if output.exists() and any(output.iterdir()):
        raise DataValidationError("Use a new empty directory for synthetic data.")
    output.mkdir(parents=True, exist_ok=True)
    rng = np.random.default_rng(seed)
    files = []
    for participant in range(participants):
        rows = []
        participant_id = f"synthetic_{participant + 1:04d}"
        baseline = float(rng.normal(420, 35))
        effect = float(rng.normal(40, 20))
        phases = [("practice", 0, 3)] + [("experiment", block, rules.repetitions_per_pattern_per_block) for block in range(1, rules.blocks + 1)]
        phase_indices = {"practice": 0, "experiment": 0}
        for phase, block, repetitions in phases:
            patterns = list(PATTERNS) * repetitions
            rng.shuffle(patterns)
            for pattern in patterns:
                phase_indices[phase] += 1
                direction, condition, correct_response = PATTERNS[pattern]
                interrupted = bool(rng.random() < .008)
                omission = not interrupted and bool(rng.random() < .025)
                response = "" if interrupted or omission else correct_response
                if response and rng.random() < (.03 if condition == "congruent" else .07):
                    response = "f" if correct_response == "j" else "j"
                rt = None if not response else round(float(np.clip(rng.normal(baseline + (effect if condition == "incongruent" else 0), 55), 210, 1450)), 3)
                rows.append({
                    "participant_id": participant_id,
                    "protocol_version": "synthetic-flanker-touch-0.2",
                    "language": ["pt-BR", "fr", "en"][participant % 3],
                    "session_kind": "synthetic", "input_method": "touch",
                    "phase": phase, "block": block,
                    "trial_index": phase_indices[phase], "stimulus": pattern,
                    "target_direction": direction, "congruency": condition,
                    "correct_response": correct_response, "response": response,
                    "correct": bool(response and response == correct_response),
                    "rt_ms": rt, "omission": omission,
                    "interrupted": interrupted,
                    "interruption_reason": "synthetic_focus_loss" if interrupted else "",
                    "interruption_stage": "fixation" if interrupted else "",
                    "stimulus_presented": not interrupted, "fixation_actual_ms": 500,
                })
        path = output / f"{participant_id}.csv"
        with path.open("w", encoding="utf-8", newline="") as handle:
            writer = csv.DictWriter(handle, fieldnames=COLUMNS)
            writer.writeheader()
            writer.writerows(rows)
        files.append(path)
    return files


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--participants", type=int, default=10)
    parser.add_argument("--seed", type=int, default=20261206)
    parser.add_argument("--config", type=Path, default=Path(__file__).with_name("config.json"))
    args = parser.parse_args(argv)
    try:
        files = generate(args.output, args.participants, args.seed, load_rules(args.config))
    except (ValueError, OSError) as exc:
        if isinstance(exc, ValueError):
            parser.exit(2, f"Synthetic generation rejected: {exc}\n")
        parser.exit(2, "Could not write synthetic test data.\n")
    print(f"Generated {len(files)} SYNTHETIC sessions; no real participant data.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
