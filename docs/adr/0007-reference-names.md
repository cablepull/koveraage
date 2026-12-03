# ADR 0007: Names are copied from published references by a tool

- **Status:** Accepted. Built in 0.1.0.
- **Date:** 2026-12-03
- **Decided by:** Mehmet Yilmaz (cablepull)

## Context

Technique and telemetry names must come from their published references and be checked, not
written from memory. Checking found that ATT&CK 20.1 has deprecated every data source object;
data components are the live vocabulary, reached from techniques through detection strategies and
analytics.

## Decision

1. Koveraage's unit of telemetry is the **data component**. The term "data source" is not used.
2. `tools/reference.py` reads the published ATT&CK and ATLAS files and writes
   `examples/reference.json`: technique names, tactics, component names, and which components can
   show which technique. It stops on any id that is missing, revoked or deprecated.
3. The example generator takes every name from that file. A name that is not in it stops the
   build.
4. A dataset may define its own components, marked `"source": "dataset"`. ATLAS publishes none, so
   the AI example does this.
5. The reference files are not in the repository. Their versions and SHA-256 hashes are.
6. The library ships no reference catalogue. A dataset carries the names it uses.

## Alternatives rejected

- **Bundle the whole of ATT&CK.** Rejected: 55 MB of source for a few dozen names, and a second
  thing to keep current.
- **Keep the old data source names.** Rejected: they are deprecated in the reference.

## Consequences

- A technique whose reference names no component (`T0831` in ICS 20.1) yields "no feed could tell
  us" unless the step names components itself.
- Topoyaki's AI example pins an older ATLAS; two of its ids are not in the current one. Recorded
  in docs/VERIFICATION.md.
