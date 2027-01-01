"""La méthode simple : une vingtaine de motifs, comme on en trouve dans un pare-feu. Elle sert de point de comparaison."""

import re

MOTIFS = {
    "script": r"<\s*(?:script|svg|img|iframe|embed|object|body)\b|\bon(?:error|load|click|mouseover|focus)\s*=|javascript:|document\.cookie",
    "base": r"\bunion\b.{0,20}\bselect\b|\bselect\b.{1,80}\bfrom\b|\b(?:or|and)\b\s*['\"(]?\s*['\"]?\w+['\"]?\s*=\s*['\"]?\w+|sleep\s*\(|benchmark\s*\(|waitfor\s+delay|information_schema|;\s*(?:drop|insert|update|delete)\b|extractvalue\s*\(|'\s*--",
    "fichiers": r"\.\.[/\\]|/etc/(?:passwd|shadow|hosts)|win\.ini|boot\.ini|/\.(?:git|env|svn|htaccess|aws|ssh)\b|web-inf",
    "commande": r"[;|&`]\s*(?:cat|ls|id|whoami|wget|curl|nc|bash|sh|sleep|ping|uname)\b(?!\s*[=.])|\$\([^)]*\)|/bin/(?:ba)?sh|cmd\.exe|powershell(?:\.exe)?\s+-",
    "code": r"<\?php|\$\{[^}]*\}|(?:eval|system|exec|passthru|phpinfo|base64_decode|print)\s*\(|java\.lang|php://|\{\{.*\}\}.*\(",
    "reponse": r"[␍␊]\s*[\w-]+\s*:",
}
_PRETS = {c: re.compile(m, re.I | re.A) for c, m in MOTIFS.items()}


def juger(plat: str) -> str:
    """Le texte doit déjà être aplati."""
    return next((c for c, m in _PRETS.items() if m.search(plat)), "client")
