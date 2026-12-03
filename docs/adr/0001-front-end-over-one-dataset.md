# ADR 0001: A front end over one dataset; it reads exports and collects nothing

- **Status:** Accepted. Built in 0.1.0.
- **Date:** 2026-12-03
- **Decided by:** Mehmet Yilmaz (cablepull)

## Context

The question is "would we see it?" for every way an attacker could reach us. Answering it needs
two kinds of information that already exist in other tools: what is reachable (attack surface
tools) and what is observed (sensor inventories, log pipelines, detection catalogues, test
results). The family's other members, Tempora, Topoyaki and Whoamami, are front ends that read one
JSON document.

## Decision

1. Koveraage is a front end only. It does not scan, collect logs, store or query.
2. It reads one JSON dataset in a versioned input contract (`koveraage: "1"`).
3. The contract has a JSON schema, and a validator that reports every problem at once with a path
   to each. Nothing is analysed until the validator reports none.
4. It is tool-agnostic. The contract names classes of source, never vendors. A new tool is a new
   export script, outside this repository.
5. Compliance and control gap analysis against a framework is out of scope.

## Alternatives rejected

- **Connectors to scanners and SIEMs.** Rejected: it would make Koveraage a collector with
  credentials, and tie it to vendors.
- **Analyse a partly valid dataset.** Rejected: an analysis of a malformed dataset would show
  absences that are really typing errors. The whole product is about not mistaking one kind of
  absence for another.

## Consequences

- Someone has to write the exports. The contract and the guide for language models carry that load.
- Because analysis runs only on valid input, the two engines need to agree on validation messages
  exactly, and on nothing about malformed data beyond that.
