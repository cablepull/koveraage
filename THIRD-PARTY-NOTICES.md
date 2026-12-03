# Third-party notices

Koveraage's code has no third-party dependencies: none at run time, and none compiled into the
WebAssembly engine. The renderer, both engines and the JSON reader in the Rust engine are original
to this project. The project icon was supplied by the author.

## Names copied from published references

The example datasets and `examples/reference.json` contain technique names, tactic names, data
component names and the links between techniques and data components. These are copied by
`tools/reference.py` from the files below and are not Koveraage's work. What was checked, and
against which file, is in [docs/VERIFICATION.md](docs/VERIFICATION.md). None of the source files
is included in this repository.

**MITRE ATT&CK** (Enterprise and ICS, version 20.1):

> © 2026 The MITRE Corporation. This work is reproduced and distributed with the permission of
> The MITRE Corporation.

ATT&CK is licensed by The MITRE Corporation for research, development and commercial purposes,
provided the copyright designation and licence are reproduced in any copy. The licence text read
for this is `LICENSE.txt` in <https://github.com/mitre-attack/attack-stix-data>. Koveraage's own
licence does not change the terms on those names.

**MITRE ATLAS** (version 2026.11): Copyright 2021-2026 MITRE. Licensed under the Apache License,
Version 2.0, <https://www.apache.org/licenses/LICENSE-2.0>.

MITRE, ATT&CK and ATLAS are marks of The MITRE Corporation. Koveraage is not affiliated with or
endorsed by MITRE.

## Everything else

Names of data components that begin `x:` in the Umami Assist example are that dataset's own. No
published reference names them.

The example datasets are contrived. Any similarity to real companies is coincidental.
