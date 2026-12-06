"""Public-boundary checks use temporary, explicitly fictional data only."""
from __future__ import annotations

import contextlib
import io
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

from tools.verify_public import REQUIRED_FILES, main, verify_public


class PublicBoundaryTests(unittest.TestCase):
    def setUp(self) -> None:
        self.temporary = tempfile.TemporaryDirectory(prefix="flanker-public-test-")
        self.root = Path(self.temporary.name) / "site"
        self.root.mkdir()
        for relative in REQUIRED_FILES:
            path = self.root / relative
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text("", encoding="utf-8")
        (self.root / "config.js").write_text(
            "window.FLANKER_CONFIG = {\n collectionOpen: false,\n protocolFinalized: false\n};\n",
            encoding="utf-8",
        )
        (self.root / "index.html").write_text(
            '<!doctype html><link rel="stylesheet" href="styles.css">'
            '<link rel="icon" href="assets/mark.svg"><script src="config.js"></script>'
            '<script src="js/app.js"></script>', encoding="utf-8",
        )

    def tearDown(self) -> None:
        self.temporary.cleanup()

    def test_only_approved_local_sources_and_local_css_assets_pass(self) -> None:
        (self.root / "styles.css").write_text('body { background-image: url("assets/mark.svg"); }', encoding="utf-8")
        (self.root / "project.html").write_text('<link href="styles.css" rel="stylesheet"><a href="https://doi.org/example">Reference</a>', encoding="utf-8")
        result = verify_public(self.root)
        self.assertTrue(result.ok, result.failures)
        self.assertEqual(result.files, len(REQUIRED_FILES) + 1)

    def test_data_exports_and_unapproved_code_fail_without_printing_private_names_or_contents(self) -> None:
        secret = "FICTIONAL_PRIVATE_NAME_197"
        (self.root / f"identity-{secret}.json").write_text('{"full_name":"' + secret + '","age":30}', encoding="utf-8")
        (self.root / "js/extra.js").write_text("", encoding="utf-8")
        result = verify_public(self.root)
        self.assertIn("DATA_FILE", result.failures)
        self.assertIn("PRIVATE_PATH", result.failures)
        self.assertIn("UNAPPROVED_FILE", result.failures)
        output = io.StringIO()
        with contextlib.redirect_stdout(output):
            exit_code = main(["--site", str(self.root)])
        self.assertEqual(exit_code, 1)
        self.assertNotIn(secret, output.getvalue())
        self.assertNotIn(str(self.root), output.getvalue())
        self.assertNotIn("full_name", output.getvalue())

    def test_compound_data_suffix_and_private_directory_are_rejected(self) -> None:
        (self.root / "trials.csv.txt").write_text("fictional only", encoding="utf-8")
        private = self.root / "private"
        private.mkdir()
        (private / "hidden.csv").write_text("fictional only", encoding="utf-8")
        result = verify_public(self.root)
        self.assertIn("DATA_FILE", result.failures)
        self.assertIn("PRIVATE_PATH", result.failures)
        self.assertIn("DIRECTORY", result.failures)

    def test_remote_html_resources_and_missing_local_scripts_are_rejected(self) -> None:
        for reference, expected in [
            ("https://unpkg.com/library.js", "REMOTE_REFERENCE"),
            ("//cdn.example.org/library.js", "REMOTE_REFERENCE"),
            ("js/missing.js", "MISSING_REFERENCE"),
            ("JS/APP.JS", "MISSING_REFERENCE"),
            ("../private.csv", "OUTSIDE_PUBLIC_ROOT"),
            ("%2e%2e/private.csv", "OUTSIDE_PUBLIC_ROOT"),
            ("/js/app.js", "REFERENCE"),
        ]:
            with self.subTest(reference=reference):
                (self.root / "index.html").write_text(f'<script src="{reference}"></script>', encoding="utf-8")
                self.assertIn(expected, verify_public(self.root).failures)

    def test_css_imports_and_javascript_imports_must_also_be_local(self) -> None:
        for relative, content in [
            ("styles.css", "@import 'https://fonts.example.org/font.css';"),
            ("styles.css", "body {background:url(//cdn.example.org/image.svg)}"),
            ("js/app.js", "import 'https://cdn.example.org/library.js';"),
            ("js/app.js", "const module = import('https://cdn.example.org/library.js');"),
        ]:
            with self.subTest(relative=relative, content=content):
                path = self.root / relative
                original = path.read_text(encoding="utf-8")
                path.write_text(content, encoding="utf-8")
                self.assertIn("REMOTE_REFERENCE", verify_public(self.root).failures)
                path.write_text(original, encoding="utf-8")

    def test_inline_resources_cannot_hide_a_remote_dependency_and_base_is_rejected(self) -> None:
        (self.root / "index.html").write_text(
            '<base href="https://example.org/"><style>@import "https://example.org/x.css";</style>'
            '<script>import("https://example.org/x.js");</script>', encoding="utf-8",
        )
        result = verify_public(self.root)
        self.assertIn("BASE_ELEMENT", result.failures)
        self.assertEqual(result.failures.count("REMOTE_REFERENCE"), 2)

    def test_symlink_is_rejected_without_following_its_target(self) -> None:
        target = self.root.parent / "fictional-private.txt"
        target.write_text("fictional private content", encoding="utf-8")
        link = self.root / "assets/mark.svg"
        link.unlink()
        try:
            link.symlink_to(target)
        except OSError:
            # Windows may deny creation without the symlink privilege. Exercise
            # the same rejection branch without requesting elevated permissions.
            link.write_text("placeholder for simulated link", encoding="utf-8")
            with patch("tools.verify_public._is_link", side_effect=lambda path: path == link):
                result = verify_public(self.root)
        else:
            result = verify_public(self.root)
        self.assertIn("SYMLINK", result.failures)

    def test_open_collection_requires_explicit_release_flag_but_no_extra_policy_gate(self) -> None:
        config = self.root / "config.js"
        config.write_text("window.FLANKER_CONFIG = {\n collectionOpen: true\n};\n", encoding="utf-8")
        self.assertIn("COLLECTION_OPEN", verify_public(self.root).failures)
        self.assertTrue(verify_public(self.root, release=True).ok)

    def test_missing_configuration_and_required_files_fail(self) -> None:
        (self.root / "config.js").write_text("// No collection state", encoding="utf-8")
        (self.root / "vendor/jspsych-LICENSE.txt").unlink()
        result = verify_public(self.root)
        self.assertIn("CONFIG_STATE", result.failures)
        self.assertIn("MISSING_FILE", result.failures)


if __name__ == "__main__":
    unittest.main()
