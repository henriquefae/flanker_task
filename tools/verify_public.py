"""Check the explicit public build boundary without reading unapproved data files.

This structural check cannot identify an arbitrary real person's name embedded in
otherwise approved source code. Review public source content as well. Real trial
and identity files belong outside both this directory and the repository.

Default: require collectionOpen:false for the pilot handoff. --release allows an
open collection configuration; it adds no approval or external-service workflow.
Only counts and fixed diagnostic codes are printed, never filenames or contents.
"""
from __future__ import annotations

import argparse
from collections import Counter
from dataclasses import dataclass, field
from html.parser import HTMLParser
import os
from pathlib import Path, PurePosixPath
import posixpath
import re
import stat
import sys
from urllib.parse import unquote, urlsplit


DEFAULT_SITE = Path(__file__).resolve().parents[1] / "site"
APPROVED_FILES = frozenset({
    ".nojekyll", "index.html", "project.html", "styles.css", "config.js",
    "assets/mark.svg", "js/app.js", "js/core.js", "js/i18n.js",
    "js/transport.js", "js/trial-plugin.js", "vendor/jspsych-8.3.0.js",
    "vendor/jspsych-LICENSE.txt", "vendor/README.txt",
})
REQUIRED_FILES = APPROVED_FILES - {"project.html"}
APPROVED_DIRECTORIES = frozenset({"assets", "js", "vendor"})
DATA_SUFFIXES = frozenset({
    ".csv", ".tsv", ".json", ".jsonl", ".ndjson", ".xlsx", ".xls",
    ".ods", ".log", ".parquet", ".feather", ".sqlite", ".sqlite3",
    ".db", ".sql", ".pkl", ".pickle", ".rds", ".sav", ".zip",
    ".gz", ".7z", ".tar",
})
PRIVATE_PATH_WORDS = frozenset({
    "data", "dados", "private", "privado", "personal", "participants",
    "participant", "participantes", "identities", "identity", "identidade",
    "identificacao", "identificação", "exports", "export", "sessions",
    "session", "downloads", "raw", "responses", "respostas",
})
DIAGNOSTICS = {
    "PUBLIC_ROOT": "A pasta pública não existe ou não é uma pasta regular.",
    "SYMLINK": "Links simbólicos e junções não são permitidos na pasta pública.",
    "DIRECTORY": "Há uma pasta fora da lista pública permitida.",
    "PRIVATE_PATH": "Há um caminho com nome reservado para dados privados ou exportações.",
    "DATA_FILE": "Há um arquivo com extensão de dados ou de arquivo compactado.",
    "UNAPPROVED_FILE": "Há um arquivo fora da lista pública permitida.",
    "FILE_TYPE": "Há uma entrada que não é um arquivo regular.",
    "MISSING_FILE": "Falta um arquivo público obrigatório.",
    "READ_ERROR": "Não foi possível ler um arquivo de código aprovado como UTF-8.",
    "WALK_ERROR": "Não foi possível inspecionar toda a pasta pública.",
    "REFERENCE": "Uma referência local é vazia, inválida ou usa um caminho absoluto.",
    "REMOTE_REFERENCE": "Uma dependência HTML, CSS ou JavaScript usa endereço externo.",
    "OUTSIDE_PUBLIC_ROOT": "Uma referência tenta sair da pasta pública.",
    "MISSING_REFERENCE": "Uma referência local não corresponde a um arquivo existente com a mesma grafia.",
    "BASE_ELEMENT": "Um elemento base altera a resolução das referências locais.",
    "CONFIG_STATE": "Não foi possível determinar collectionOpen na configuração pública.",
    "COLLECTION_OPEN": "A coleta está aberta; use --release para verificar uma publicação de coleta aberta.",
}


@dataclass
class Verification:
    files: int = 0
    passed: int = 0
    failures: list[str] = field(default_factory=list)

    @property
    def ok(self) -> bool:
        return not self.failures

    def check(self, condition: bool, code: str) -> bool:
        if condition:
            self.passed += 1
        else:
            self.failures.append(code)
        return condition


def _is_link(path: Path) -> bool:
    return path.is_symlink() or bool(getattr(path, "is_junction", lambda: False)())


def _private_path(path: PurePosixPath) -> bool:
    for part in path.parts:
        stem = part.casefold()
        if stem in PRIVATE_PATH_WORDS or stem.startswith(("identity-", "participant-", "flanker-")):
            return True
    return False


class _HTMLResources(HTMLParser):
    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.references: list[str] = []
        self.scripts: list[str] = []
        self.styles: list[str] = []
        self.has_base = False
        self._inline: str | None = None

    def handle_starttag(self, tag: str, attributes: list[tuple[str, str | None]]) -> None:
        attrs = dict(attributes)
        if tag == "base":
            self.has_base = True
        elif tag == "script":
            if "src" in attrs:
                self.references.append(attrs["src"] or "")
                self._inline = None
            else:
                self._inline = "script"
        elif tag == "link":
            self.references.append(attrs.get("href") or "")
        elif tag == "style":
            self._inline = "style"

    def handle_endtag(self, tag: str) -> None:
        if tag in {"script", "style"}:
            self._inline = None

    def handle_data(self, data: str) -> None:
        if self._inline == "script":
            self.scripts.append(data)
        elif self._inline == "style":
            self.styles.append(data)


CSS_URL = re.compile(r"url\(\s*(?:'([^']*)'|\"([^\"]*)\"|([^)]*?))\s*\)", re.IGNORECASE)
CSS_IMPORT = re.compile(r"@import\s+(['\"])(.*?)\1", re.IGNORECASE)
JS_IMPORT = re.compile(
    r"(?:\bimport\s*(?:[^;\n]*?\bfrom\s*)?|\b(?:import|importScripts)\s*\(|"
    r"\bnew\s+(?:Shared)?Worker\s*\()\s*(['\"])(.*?)\1"
)


def verify_public(site_root: Path | str = DEFAULT_SITE, *, release: bool = False) -> Verification:
    result = Verification()
    root = Path(site_root).absolute()
    if not result.check(not _is_link(root), "SYMLINK"):
        return result
    if not result.check(root.is_dir(), "PUBLIC_ROOT"):
        return result

    inventory: set[str] = set()
    approved_sources: dict[str, str] = {}

    def walk_error(_error: OSError) -> None:
        result.check(False, "WALK_ERROR")

    for directory, directories, filenames in os.walk(root, topdown=True, followlinks=False, onerror=walk_error):
        parent = Path(directory)
        for name in list(directories):
            path = parent / name
            relative = PurePosixPath(path.relative_to(root).as_posix())
            safe_link = result.check(not _is_link(path), "SYMLINK")
            safe_name = result.check(not _private_path(relative), "PRIVATE_PATH")
            approved = result.check(str(relative) in APPROVED_DIRECTORIES, "DIRECTORY")
            if not (safe_link and safe_name and approved):
                directories.remove(name)
        for name in filenames:
            path = parent / name
            relative = PurePosixPath(path.relative_to(root).as_posix())
            result.files += 1
            if not result.check(not _is_link(path), "SYMLINK"):
                continue
            try:
                regular = stat.S_ISREG(path.stat(follow_symlinks=False).st_mode)
            except OSError:
                regular = False
            if not result.check(regular, "FILE_TYPE"):
                continue
            inventory.add(str(relative))
            result.check(not _private_path(relative), "PRIVATE_PATH")
            result.check(not any(suffix.casefold() in DATA_SUFFIXES for suffix in relative.suffixes), "DATA_FILE")
            if not result.check(str(relative) in APPROVED_FILES, "UNAPPROVED_FILE"):
                continue  # Do not open a file that could contain private data.
            if relative.suffix in {".html", ".css", ".js"}:
                try:
                    approved_sources[str(relative)] = path.read_text(encoding="utf-8-sig")
                    result.check(True, "READ_ERROR")
                except (OSError, UnicodeError):
                    result.check(False, "READ_ERROR")

    for required in sorted(REQUIRED_FILES):
        result.check(required in inventory, "MISSING_FILE")

    def local_reference(base: str, reference: str) -> None:
        reference = reference.strip()
        try:
            url = urlsplit(reference)
        except ValueError:
            result.check(False, "REFERENCE")
            return
        if not result.check(not url.scheme and not url.netloc, "REMOTE_REFERENCE"):
            return
        if not reference or "\\" in reference or url.path.startswith("/"):
            result.check(False, "REFERENCE")
            return
        if not url.path and url.fragment:
            result.check(True, "REFERENCE")
            return
        decoded = unquote(url.path)
        if not decoded or "\\" in decoded or decoded.startswith("/") or "\x00" in decoded:
            result.check(False, "REFERENCE")
            return
        normalized = posixpath.normpath(str(PurePosixPath(base).parent / decoded))
        if not result.check(normalized != ".." and not normalized.startswith("../"), "OUTSIDE_PUBLIC_ROOT"):
            return
        result.check(normalized in inventory, "MISSING_REFERENCE")

    def javascript(base: str, source: str) -> None:
        for match in JS_IMPORT.finditer(source):
            local_reference(base, match.group(2))

    def stylesheet(base: str, source: str) -> None:
        for match in CSS_URL.finditer(source):
            local_reference(base, next(value for value in match.groups() if value is not None))
        for match in CSS_IMPORT.finditer(source):
            local_reference(base, match.group(2))

    for relative, source in approved_sources.items():
        if relative.endswith(".html"):
            parser = _HTMLResources()
            parser.feed(source)
            result.check(not parser.has_base, "BASE_ELEMENT")
            for reference in parser.references:
                local_reference(relative, reference)
            for inline in parser.scripts:
                javascript(relative, inline)
            for inline in parser.styles:
                stylesheet(relative, inline)
        elif relative.endswith(".css"):
            stylesheet(relative, source)
        elif relative.endswith(".js"):
            javascript(relative, source)

    config = approved_sources.get("config.js", "")
    states = re.findall(r"(?m)^\s*collectionOpen\s*:\s*(true|false)\b", config)
    if result.check(len(states) == 1, "CONFIG_STATE"):
        result.check(release or states[0] == "false", "COLLECTION_OPEN")
    return result


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Verifica somente os arquivos permitidos para publicação.")
    parser.add_argument("--site", type=Path, default=DEFAULT_SITE, help="Pasta pública a inspecionar.")
    parser.add_argument("--release", action="store_true", help="Permite collectionOpen:true na configuração.")
    arguments = parser.parse_args(argv)
    result = verify_public(arguments.site, release=arguments.release)
    print(f"Verificação pública: {result.files} arquivos; {result.passed} verificações aprovadas; {len(result.failures)} falhas.")
    for code, count in sorted(Counter(result.failures).items()):
        print(f"{code} ({count}): {DIAGNOSTICS[code]}")
    return 0 if result.ok else 1


if __name__ == "__main__":
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    raise SystemExit(main())
