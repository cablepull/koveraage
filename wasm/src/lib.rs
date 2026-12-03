// koveraage engine, WebAssembly build. Must give the same answers as src/engine.js, which is the reference.
// Copyright (c) 2026 Mehmet Yilmaz. PolyForm Noncommercial 1.0.0
// No dependencies. Read src/engine.js beside this file: the functions have the same names and run in the same order,
// because the order of evaluation decides the order of the disagreements list.
mod json;
use json::{b, n, obj, s, strs, J};
use std::cell::RefCell;
use std::cmp::Ordering;

const VERSION: &str = "0.1.0";
const CONTRACT: &str = "1";
const LINKS: [&str; 6] = ["exposed", "emitted", "collected", "retained", "detected", "validated"];
const CLASSES: [&str; 9] = ["attackSurface", "controlPlane", "identityAndAccess", "runtimeSensor", "eventStore", "detectionCatalogue", "detectionTest", "derivedAnalyzer", "declaredRecord"];
const VANTAGES: [&str; 2] = ["outside", "inside"];
const RUNGS: [&str; 4] = ["declared", "deployed", "fired", "tested"];
const COMPONENT_ATTRS: [&str; 3] = ["emits", "collects", "retains"];
const SPEAKS: [&str; 10] = ["exists", "owner", "exposure", "emits", "collects", "retains", "declared", "deployed", "fired", "tested"];
const CORE_RINGS: [(&str, &str, &str, i64); 9] = [
    ("internet", "Internet", "network", 0), ("partner", "Partner or vendor connection", "network", 1), ("foothold", "From a compromised workstation", "network", 2),
    ("internal", "Internal servers only", "network", 3), ("isolated", "Isolated segment", "network", 4),
    ("anonymous", "No identity needed", "access", 0), ("external", "An outside identity", "access", 1), ("workforce", "Any workforce identity", "access", 2), ("privileged", "A privileged identity", "access", 3),
];
const KINDS: [(&str, i64); 11] = [("unknownInside", 10), ("silent", 8), ("uncollected", 7), ("unread", 6), ("unretained", 5), ("unproven", 4), ("missedOutside", 3), ("disputed", 2), ("datasetGap", 0), ("notExposed", 0), ("covered", 0)];
const RING_WEIGHT: [i64; 5] = [5, 4, 3, 2, 1];

/* ---- small helpers, the same ones as the JavaScript engine ---- */
fn cmp_js(a: &str, b: &str) -> Ordering { a.encode_utf16().cmp(b.encode_utf16()) }
fn sort_str(v: &mut Vec<String>) { v.sort_by(|a, b| cmp_js(a, b)); }
fn has(list: &[String], x: &str) -> bool { list.iter().any(|y| y == x) }
fn hasc(list: &[&str], x: &J) -> bool { match x { J::Str(t) => list.contains(&t.as_str()), _ => false } }
fn hasj(list: &[String], x: Option<&J>) -> bool { match x { Some(J::Str(t)) => has(list, t), _ => false } }
fn push(list: &mut Vec<String>, x: &str) { if !has(list, x) { list.push(x.to_string()); } }
fn is_str(v: Option<&J>) -> bool { matches!(v, Some(J::Str(t)) if !t.is_empty()) }
fn is_int(v: &J) -> bool { matches!(v, J::Num(x) if x.is_finite() && x.floor() == *x && *x >= 0.0 && *x < 1e9) }
fn int(v: &J) -> i64 { match v { J::Num(x) => *x as i64, _ => 0 } }
fn show(v: Option<&J>) -> String { match v { Some(J::Str(t)) => t.clone(), None => "(missing)".to_string(), _ => "(not a string)".to_string() } }
fn name_of(x: &J) -> String { match x.at("name") { J::Str(t) => t.clone(), _ => x.at("id").text().to_string() } }
fn text_of(x: &J, key: &str) -> String { match x.at(key) { J::Str(t) => t.clone(), _ => String::new() } }
fn find<'a>(list: &'a [J], id: &str) -> Option<&'a J> { list.iter().find(|x| x.at("id").text() == id) }
fn string_list(v: &J) -> Vec<String> { v.arr().iter().filter_map(|x| x.as_str()).map(|x| x.to_string()).collect() }

/// Timestamps are exactly YYYY-MM-DDTHH:MM:SSZ. Returns seconds since 1970, or -1.
fn stamp(v: &J) -> i64 {
    let t = match v { J::Str(t) => t.as_bytes(), _ => return -1 };
    if t.len() != 20 { return -1; }
    let pat = b"dddd-dd-ddTdd:dd:ddZ";
    for i in 0..20 { if pat[i] == b'd' { if !t[i].is_ascii_digit() { return -1; } } else if t[i] != pat[i] { return -1; } }
    let num = |a: usize, z: usize| -> i64 { t[a..z].iter().fold(0i64, |acc, c| acc * 10 + (*c - b'0') as i64) };
    let (y, m, d, hh, mm, ss) = (num(0, 4), num(5, 7), num(8, 10), num(11, 13), num(14, 16), num(17, 19));
    if !(1..=12).contains(&m) || !(1..=31).contains(&d) || hh > 23 || mm > 59 || ss > 59 { return -1; }
    let yy = if m <= 2 { y - 1 } else { y };
    let era = yy.div_euclid(400);
    let yoe = yy - era * 400;
    let mp = (m + 9) % 12;
    let doy = (153 * mp + 2) / 5 + d - 1;
    let doe = yoe * 365 + yoe / 4 - yoe / 100 + doy;
    (era * 146097 + doe - 719468) * 86400 + hh * 3600 + mm * 60 + ss
}

/* ---- validation: every problem, each with a path ---- */
struct V { p: Vec<J> }
impl V {
    fn bad(&mut self, path: &str, message: &str) { self.p.push(obj(vec![("path", s(path)), ("message", s(message))])); }
    fn refs(&mut self, v: Option<&J>, known: &[String], p: &str, what: &str, required: bool) {
        let v = match v { None => { if required { self.bad(p, "is required and must be an array"); } return; } Some(v) => v };
        let list = match v.as_arr() { None => { self.bad(p, "must be an array"); return; } Some(l) => l };
        for (i, x) in list.iter().enumerate() {
            if !hasj(known, Some(x)) { self.bad(&format!("{}[{}]", p, i), &format!("is not a known {}: {}", what, show(Some(x)))); }
        }
    }
    fn scope(&mut self, sc: Option<&J>, p: &str, boundaries: &[String], assets: &[String]) {
        let sc = match sc { None => return, Some(x) => x };
        if !sc.is_obj() { self.bad(p, "must be an object: {\"all\": true}, {\"boundaries\": [...]} or {\"assets\": [...]}"); return; }
        if let Some(a) = sc.get("all") { if *a != J::Bool(true) { self.bad(&format!("{}.all", p), "must be true when present"); } }
        if sc.get("boundaries").is_some() { self.refs(sc.get("boundaries"), boundaries, &format!("{}.boundaries", p), "boundary", false); }
        if sc.get("assets").is_some() { self.refs(sc.get("assets"), assets, &format!("{}.assets", p), "asset", false); }
        if sc.get("all").is_none() && sc.get("boundaries").is_none() && sc.get("assets").is_none() { self.bad(p, "names nothing: give all, boundaries or assets"); }
    }
}
const NAMES: [&str; 12] = ["rings", "boundaries", "feeds", "components", "techniques", "assets", "routes", "steps", "paths", "detections", "claims", "adjudications"];

fn validate(ds: &J) -> Vec<J> {
    let mut v = V { p: Vec::new() };
    if !ds.is_obj() { v.bad("", "the dataset must be a JSON object"); return v.p; }
    if ds.get("koveraage") != Some(&J::Str(CONTRACT.to_string())) { v.bad("koveraage", &format!("must be the string \"{}\", the input contract version", CONTRACT)); }
    let meta = ds.at("meta");
    if !meta.is_obj() { v.bad("meta", "must be an object"); } else {
        if !is_str(meta.get("id")) { v.bad("meta.id", "must be a non-empty string"); }
        if stamp(meta.at("asOf")) < 0 { v.bad("meta.asOf", "must be a UTC timestamp like 2026-12-01T12:00:00Z"); }
        for k in ["retentionDays", "validationDays", "staleDays"] { if let Some(x) = meta.get(k) { if !is_int(x) { v.bad(&format!("meta.{}", k), "must be a whole number of days"); } } }
    }
    let mut ids: Vec<Vec<String>> = Vec::new();
    for name in NAMES {
        let mut mine: Vec<String> = Vec::new();
        match ds.get(name) {
            None => { if name == "feeds" || name == "assets" { v.bad(name, "is required and must be an array"); } }
            Some(list) => match list.as_arr() {
                None => v.bad(name, "must be an array"),
                Some(items) => if name != "claims" && name != "adjudications" {
                    for (i, x) in items.iter().enumerate() {
                        let p = format!("{}[{}]", name, i);
                        if !x.is_obj() { v.bad(&p, "must be an object"); continue; }
                        if !is_str(x.get("id")) { v.bad(&format!("{}.id", p), "must be a non-empty string"); continue; }
                        let id = x.at("id").text();
                        if has(&mine, id) { v.bad(&format!("{}.id", p), &format!("is used twice: {}", id)); } else { mine.push(id.to_string()); }
                    }
                },
            },
        }
        ids.push(mine);
    }
    let idx = |name: &str| NAMES.iter().position(|x| *x == name).unwrap();
    let (rings, boundaries, feeds, components, techniques, assets, routes, steps, detections) =
        (ids[idx("rings")].clone(), ids[idx("boundaries")].clone(), ids[idx("feeds")].clone(), ids[idx("components")].clone(), ids[idx("techniques")].clone(), ids[idx("assets")].clone(), ids[idx("routes")].clone(), ids[idx("steps")].clone(), ids[idx("detections")].clone());
    for id in &assets { if has(&routes, id) || has(&detections, id) { v.bad("assets", &format!("the id {} is also a route or a detection; claims could not tell them apart", id)); } }
    for id in &routes { if has(&detections, id) { v.bad("routes", &format!("the id {} is also a detection; claims could not tell them apart", id)); } }
    let mut ring_ids: Vec<String> = CORE_RINGS.iter().map(|r| r.0.to_string()).collect();
    ring_ids.extend(rings.iter().cloned());
    let each = |name: &str| -> Vec<(J, String)> { ds.at(name).arr().iter().enumerate().filter(|(_, x)| x.is_obj()).map(|(i, x)| (x.clone(), format!("{}[{}]", name, i))).collect() };
    for (x, p) in each("rings") {
        if !is_str(x.get("axis")) { v.bad(&format!("{}.axis", p), "must be a non-empty string"); }
        if !is_int(x.at("rank")) { v.bad(&format!("{}.rank", p), "must be a whole number, 0 for the most exposed ring of its axis"); }
    }
    for (x, p) in each("boundaries") { if x.get("parent").is_some() && !hasj(&boundaries, x.get("parent")) { v.bad(&format!("{}.parent", p), &format!("is not a known boundary: {}", show(x.get("parent")))); } }
    for (x, p) in each("feeds") {
        if !hasc(&CLASSES, x.at("class")) { v.bad(&format!("{}.class", p), &format!("must be one of {}", CLASSES.join(", "))); }
        if !hasc(&VANTAGES, x.at("vantage")) { v.bad(&format!("{}.vantage", p), "must be outside or inside"); }
        if let Some(sf) = x.get("speaksFor") { if sf.as_arr().is_none() { v.bad(&format!("{}.speaksFor", p), "must be an array"); } }
        for (i, sp) in x.at("speaksFor").arr().iter().enumerate() {
            let q = format!("{}.speaksFor[{}]", p, i);
            if !sp.is_obj() { v.bad(&q, "must be an object"); continue; }
            if !hasc(&SPEAKS, sp.at("attribute")) { v.bad(&format!("{}.attribute", q), &format!("must be one of {}", SPEAKS.join(", "))); }
            v.scope(sp.get("scope"), &format!("{}.scope", q), &boundaries, &assets);
            if sp.get("components").is_some() { v.refs(sp.get("components"), &components, &format!("{}.components", q), "component", false); }
            if sp.get("rings").is_some() { v.refs(sp.get("rings"), &ring_ids, &format!("{}.rings", q), "ring", false); }
        }
    }
    for (x, p) in each("techniques") { v.refs(x.get("components"), &components, &format!("{}.components", p), "component", false); }
    for (x, p) in each("assets") { if x.get("boundary").is_some() && !hasj(&boundaries, x.get("boundary")) { v.bad(&format!("{}.boundary", p), &format!("is not a known boundary: {}", show(x.get("boundary")))); } }
    for (x, p) in each("routes") {
        if !hasj(&assets, x.get("to")) { v.bad(&format!("{}.to", p), &format!("is not a known asset: {}", show(x.get("to")))); }
        if !is_str(x.get("from")) { v.bad(&format!("{}.from", p), "must be a non-empty string: an asset id or a name for where the route starts"); }
        if !hasj(&ring_ids, x.get("ring")) { v.bad(&format!("{}.ring", p), &format!("is not a known ring: {}", show(x.get("ring")))); }
    }
    for (x, p) in each("steps") {
        if !hasj(&techniques, x.get("technique")) { v.bad(&format!("{}.technique", p), &format!("is not a known technique: {}", show(x.get("technique")))); }
        if !hasj(&assets, x.get("asset")) { v.bad(&format!("{}.asset", p), &format!("is not a known asset: {}", show(x.get("asset")))); }
        if x.get("route").is_some() && !hasj(&routes, x.get("route")) { v.bad(&format!("{}.route", p), &format!("is not a known route: {}", show(x.get("route")))); }
        if x.get("needs").is_some() { v.refs(x.get("needs"), &components, &format!("{}.needs", p), "component", false); }
        if x.get("from").is_some() { v.refs(x.get("from"), &steps, &format!("{}.from", p), "step", false); }
    }
    for (x, p) in each("paths") { v.refs(x.get("steps"), &steps, &format!("{}.steps", p), "step", true); }
    for (x, p) in each("detections") {
        v.refs(x.get("techniques"), &techniques, &format!("{}.techniques", p), "technique", true);
        v.refs(x.get("reads"), &components, &format!("{}.reads", p), "component", true);
        v.scope(x.get("scope"), &format!("{}.scope", p), &boundaries, &assets);
    }
    let claim_shape = |v: &mut V, x: &J, p: &str, time_key: &str| {
        let kind = if hasj(&assets, x.get("subject")) { "asset" } else if hasj(&routes, x.get("subject")) { "route" } else if hasj(&detections, x.get("subject")) { "detection" } else { "" };
        if kind.is_empty() { v.bad(&format!("{}.subject", p), &format!("is not a known asset, route or detection: {}", show(x.get("subject")))); return; }
        if stamp(x.at(time_key)) < 0 { v.bad(&format!("{}.{}", p, time_key), "must be a UTC timestamp like 2026-12-01T12:00:00Z"); }
        let a = x.at("attribute").text();
        let cut = a.find(':');
        let (head, comp) = match cut { Some(c) => (&a[..c], &a[c + 1..]), None => (a, "") };
        let val = x.at("value");
        let is_bool = matches!(val, J::Bool(_));
        let pv = format!("{}.value", p);
        let pa = format!("{}.attribute", p);
        if kind == "detection" {
            if !RUNGS.contains(&a) { v.bad(&pa, &format!("for a detection must be one of {}", RUNGS.join(", "))); return; }
            if a == "tested" { if val.text() != "pass" && val.text() != "fail" { v.bad(&pv, "for tested must be \"pass\" or \"fail\""); } }
            else if !is_bool { v.bad(&pv, "must be true or false"); }
        } else if kind == "route" {
            if a != "exists" { v.bad(&pa, "for a route must be exists"); return; }
            if !is_bool { v.bad(&pv, "must be true or false"); }
        } else if COMPONENT_ATTRS.contains(&head) && cut.is_some() {
            if !has(&components, comp) { v.bad(&pa, &format!("names an unknown component: {}", comp)); return; }
            if head == "retains" { if !is_int(val) { v.bad(&pv, "for retains must be a whole number of days"); } }
            else if !is_bool { v.bad(&pv, "must be true or false"); }
        } else if a == "exists" { if !is_bool { v.bad(&pv, "must be true or false"); } }
        else if a == "owner" { if !is_str(x.get("value")) { v.bad(&pv, "for owner must be a non-empty string"); } }
        else if a == "exposure" { if !hasj(&ring_ids, x.get("value")) { v.bad(&pv, &format!("for exposure must be a known ring: {}", show(x.get("value")))); } }
        else { v.bad(&pa, "for an asset must be exists, owner, exposure, or emits:, collects: or retains: followed by a component id"); }
    };
    for (x, p) in each("claims") {
        if !hasj(&feeds, x.get("feed")) { v.bad(&format!("{}.feed", p), &format!("is not a known feed: {}", show(x.get("feed")))); }
        claim_shape(&mut v, &x, &p, "observedAt");
    }
    for (x, p) in each("adjudications") {
        if !is_str(x.get("author")) { v.bad(&format!("{}.author", p), "must be a non-empty string"); }
        claim_shape(&mut v, &x, &p, "decidedAt");
    }
    for name in ["claims", "adjudications"] { for (i, x) in ds.at(name).arr().iter().enumerate() { if !x.is_obj() { v.bad(&format!("{}[{}]", name, i), "must be an object"); } } }
    v.p
}

/* ---- analysis ---- */
#[derive(Clone)]
struct T { state: &'static str, proof: &'static str, feeds: Vec<String>, stale: bool }
struct C { t: T, yes: Vec<String> }
struct Got { feed: String, value: J, at: i64, observed: String }
#[derive(Clone)]
struct Ring { id: String, name: String, axis: String, rank: i64, core: bool }
#[derive(Clone)]
struct L { link: &'static str, state: &'static str, proof: &'static str, reason: String, feeds: Vec<String>, stale: bool, components: Vec<String>, detections: Vec<String> }
#[derive(Clone)]
struct Expo { ring: String, axis: String, rank: i64, outside: Vec<String>, inside: Vec<String>, routes: Vec<String> }
struct RouteO { id: String, name: String, from: String, to: String, ring: String, refv: String, exists: &'static str, feeds: Vec<String> }
struct Det { id: String, name: String, techniques: Vec<String>, reads: Vec<String>, raw_t: J, raw_r: J, scope: Option<J>, declared: L, deployed: L, fired: L, tested: L, last_tested: String, rung: i64, reading: Vec<String>, not_reading: Vec<String> }
struct AssetO { id: String, name: String, typ: String, boundary: String, refv: String, known: L, owner_state: &'static str, owner_value: String, owner_feeds: Vec<String>, exposure: Vec<Expo>, seen_outside: bool,
    telemetry: Vec<(String, &'static str, &'static str)>, steps: Vec<String>, kind: String, score: i64, depth: i64 }
#[derive(Clone)]
struct Gap { id: String, kind: &'static str, asset: String, step: String, technique: String, link: &'static str, reason: String, proof: &'static str, ring: String, rank: i64, score: i64, feeds: Vec<String>, fired: bool, rolled_up: bool }
struct StepO { id: String, technique: String, technique_name: String, asset: String, route: String, from: J, note: String, needs: Vec<String>, links: Vec<L>, depth: i64, break_at: &'static str, kind: &'static str, ring: String, rank: i64, score: i64, fired: bool }

fn unknown() -> T { T { state: "unknown", proof: "", feeds: Vec::new(), stale: false } }
fn blocked() -> T { T { state: "blocked", proof: "", feeds: Vec::new(), stale: false } }
fn link(name: &'static str, r: &T, reason: &str, comps: Vec<String>, dets: Vec<String>) -> L { L { link: name, state: r.state, proof: r.proof, reason: reason.to_string(), feeds: r.feeds.clone(), stale: r.stale, components: comps, detections: dets } }
fn link_json(l: &L) -> J { obj(vec![("link", s(l.link)), ("state", s(l.state)), ("proof", s(l.proof)), ("reason", s(&l.reason)), ("feeds", strs(&l.feeds)), ("stale", b(l.stale)), ("components", strs(&l.components)), ("detections", strs(&l.detections))]) }
fn kind_weight(kind: &str) -> i64 { KINDS.iter().find(|k| k.0 == kind).map(|k| k.1).unwrap_or(0) }
fn kind_index(kind: &str) -> usize { KINDS.iter().position(|k| k.0 == kind).unwrap_or(KINDS.len()) }
fn ring_weight(rank: i64) -> i64 { if rank < 0 { 1 } else if (rank as usize) < RING_WEIGHT.len() { RING_WEIGHT[rank as usize] } else { 1 } }
fn gap_json(g: &Gap) -> J {
    obj(vec![("id", s(&g.id)), ("kind", s(g.kind)), ("asset", s(&g.asset)), ("step", s(&g.step)), ("technique", s(&g.technique)), ("link", s(g.link)), ("reason", s(&g.reason)), ("proof", s(g.proof)), ("ring", s(&g.ring)), ("rank", n(g.rank)),
        ("score", n(g.score)), ("feeds", strs(&g.feeds)), ("fired", b(g.fired)), ("rolledUp", b(g.rolled_up))])
}
fn order(list: &mut Vec<Gap>) {
    list.sort_by(|x, y| { if x.score != y.score { return y.score.cmp(&x.score); } let (kx, ky) = (kind_index(x.kind), kind_index(y.kind)); if kx != ky { return kx.cmp(&ky); } cmp_js(&x.id, &y.id) });
}
/// a.concat(b.filter(not in a)), sorted
fn merged(a: &[String], b2: &[String]) -> Vec<String> { let mut out = a.to_vec(); for f in b2 { if !has(a, f) { out.push(f.clone()); } } sort_str(&mut out); out }

struct Ctx<'a> { feeds: &'a [J], claims: &'a [J], adjud: &'a [J], boundaries: &'a [J], as_of: i64, stale_days: i64, disagreements: RefCell<Vec<J>> }
impl<'a> Ctx<'a> {
    fn covers(&self, scope: Option<&J>, asset: &J) -> bool {
        let scope = match scope { None => return true, Some(x) => x };
        if scope.get("all") == Some(&J::Bool(true)) { return true; }
        if has(&string_list(scope.at("assets")), asset.at("id").text()) { return true; }
        let wanted = string_list(scope.at("boundaries"));
        let mut bd: Option<String> = asset.at("boundary").as_str().map(|x| x.to_string());
        let mut guard = 0;
        while let Some(cur) = bd.clone() {
            if guard >= 32 { break; }
            if has(&wanted, &cur) { return true; }
            bd = find(self.boundaries, &cur).and_then(|p| p.at("parent").as_str().map(|x| x.to_string()));
            guard += 1;
        }
        false
    }
    fn speakers(&self, attribute: &str, detail: &str, asset: Option<&J>, vantage: &str) -> Vec<String> {
        let mut out = Vec::new();
        for f in self.feeds {
            if !vantage.is_empty() && f.at("vantage").text() != vantage { continue; }
            for sp in f.at("speaksFor").arr() {
                if sp.at("attribute").text() != attribute { continue; }
                if !detail.is_empty() { if let Some(c) = sp.get("components") { if !has(&string_list(c), detail) { continue; } } }
                if !detail.is_empty() { if let Some(r) = sp.get("rings") { if !has(&string_list(r), detail) { continue; } } }
                if let Some(a) = asset { if !self.covers(sp.get("scope"), a) { continue; } }
                push(&mut out, f.at("id").text());
            }
        }
        sort_str(&mut out);
        out
    }
    fn latest(&self, subject: &str, attribute: &str, vantage: &str) -> Vec<Got> {
        let mut out: Vec<Got> = Vec::new();
        for c in self.claims {
            if c.at("subject").text() != subject || c.at("attribute").text() != attribute { continue; }
            let feed = c.at("feed").text();
            if !vantage.is_empty() && find(self.feeds, feed).map(|f| f.at("vantage").text()) != Some(vantage) { continue; }
            let t = stamp(c.at("observedAt"));
            let g = Got { feed: feed.to_string(), value: c.at("value").clone(), at: t, observed: c.at("observedAt").text().to_string() };
            match out.iter().position(|o| o.feed == feed) { None => out.push(g), Some(at) => if t >= out[at].at { out[at] = g; } }
        }
        out.sort_by(|x, y| cmp_js(&x.feed, &y.feed));
        out
    }
    fn decided(&self, subject: &str, attribute: &str) -> Option<&'a J> {
        let mut best: Option<&J> = None;
        for a in self.adjud {
            if a.at("subject").text() == subject && a.at("attribute").text() == attribute && (best.is_none() || stamp(a.at("decidedAt")) >= stamp(best.unwrap().at("decidedAt"))) { best = Some(a); }
        }
        best
    }
    fn disagree(&self, subject: &str, attribute: &str, got: &[Got], resolved: bool) {
        let mut d = self.disagreements.borrow_mut();
        if d.iter().any(|x| x.at("subject").text() == subject && x.at("attribute").text() == attribute) { return; }
        d.push(obj(vec![("subject", s(subject)), ("attribute", s(attribute)), ("resolved", b(resolved)),
            ("values", J::Arr(got.iter().map(|g| obj(vec![("feed", s(&g.feed)), ("value", g.value.clone()), ("observedAt", s(&g.observed))])).collect()))]));
    }
    fn is_stale(&self, got: &[Got]) -> bool { let mut newest = -1; for g in got { if g.at > newest { newest = g.at; } } newest >= 0 && self.as_of - newest > self.stale_days * 86400 }
    fn truth(&self, subject: &str, attribute: &str, who: Vec<String>, vantage: &str) -> T {
        let got = self.latest(subject, attribute, vantage);
        let (mut yes, mut no) = (Vec::new(), Vec::new());
        for g in &got { if g.value == J::Bool(true) { yes.push(g.feed.clone()); } else if g.value == J::Bool(false) { no.push(g.feed.clone()); } }
        let d = self.decided(subject, attribute);
        if !yes.is_empty() && !no.is_empty() {
            self.disagree(subject, attribute, &got, d.is_some());
            if d.is_none() { let mut all = yes.clone(); all.extend(no.iter().cloned()); sort_str(&mut all); return T { state: "disputed", proof: "", feeds: all, stale: self.is_stale(&got) }; }
        }
        if let Some(dv) = d.and_then(|x| x.at("value").as_bool()) { return T { state: if dv { "yes" } else { "no" }, proof: "decision", feeds: if dv { yes } else { no }, stale: false }; }
        if !yes.is_empty() { return T { state: "yes", proof: "claim", feeds: yes, stale: self.is_stale(&got) }; }
        if !no.is_empty() { return T { state: "no", proof: "claim", feeds: no, stale: self.is_stale(&got) }; }
        if !who.is_empty() { return T { state: "no", proof: "silence", feeds: who, stale: false }; }
        unknown()
    }
}
fn combine(parts: &[(String, T)]) -> C {
    let mut out = C { t: unknown(), yes: Vec::new() };
    let (mut all_no, mut any_disputed, mut any_claim) = (!parts.is_empty(), false, false);
    for (id, r) in parts {
        if r.state == "yes" { out.yes.push(id.clone()); for f in &r.feeds { push(&mut out.t.feeds, f); } if r.stale { out.t.stale = true; } }
        if r.state != "no" { all_no = false; } else if r.proof != "silence" { any_claim = true; }
        if r.state == "disputed" { any_disputed = true; }
    }
    if !out.yes.is_empty() { out.t.state = "yes"; out.t.proof = "claim"; sort_str(&mut out.t.feeds); return out; }
    out.t.stale = false;
    if any_disputed { out.t.state = "disputed"; for (_, r) in parts { if r.state == "disputed" { for f in &r.feeds { push(&mut out.t.feeds, f); } } } sort_str(&mut out.t.feeds); return out; }
    if all_no { out.t.state = "no"; out.t.proof = if any_claim { "claim" } else { "silence" }; for (_, r) in parts { for f in &r.feeds { push(&mut out.t.feeds, f); } } sort_str(&mut out.t.feeds); }
    out
}
fn head(problems: Vec<J>) -> J { obj(vec![("version", s(VERSION)), ("contract", s(CONTRACT)), ("ok", b(false)), ("problems", J::Arr(problems))]) }

fn analyze(ds: &J) -> J {
    let problems = validate(ds);
    if !problems.is_empty() { return head(problems); }
    let meta = ds.at("meta");
    let as_of = stamp(meta.at("asOf"));
    let days = |k: &str, d: i64| meta.get(k).map(int).unwrap_or(d);
    let (retention_days, validation_days, stale_days) = (days("retentionDays", 90), days("validationDays", 180), days("staleDays", 30));
    let (feeds, assets, routes, steps, detections, claims, adjud) = (ds.at("feeds").arr(), ds.at("assets").arr(), ds.at("routes").arr(), ds.at("steps").arr(), ds.at("detections").arr(), ds.at("claims").arr(), ds.at("adjudications").arr());
    let (boundaries, techniques, components, paths) = (ds.at("boundaries").arr(), ds.at("techniques").arr(), ds.at("components").arr(), ds.at("paths").arr());
    let cx = Ctx { feeds, claims, adjud, boundaries, as_of, stale_days, disagreements: RefCell::new(Vec::new()) };

    let mut rings: Vec<Ring> = CORE_RINGS.iter().map(|r| Ring { id: r.0.to_string(), name: r.1.to_string(), axis: r.2.to_string(), rank: r.3, core: true }).collect();
    for r in ds.at("rings").arr() {
        let mine = Ring { id: r.at("id").text().to_string(), name: name_of(r), axis: r.at("axis").text().to_string(), rank: int(r.at("rank")), core: false };
        match rings.iter().position(|x| x.id == mine.id) { None => rings.push(mine), Some(at) => rings[at] = mine }
    }
    let ring = |id: &str| -> Ring { rings.iter().find(|r| r.id == id).cloned().unwrap() };

    /* routes */
    let route_out: Vec<RouteO> = routes.iter().map(|r| {
        let t = cx.truth(r.at("id").text(), "exists", Vec::new(), "");
        RouteO { id: r.at("id").text().to_string(), name: name_of(r), from: r.at("from").text().to_string(), to: r.at("to").text().to_string(), ring: r.at("ring").text().to_string(), refv: text_of(r, "ref"), exists: t.state, feeds: t.feeds }
    }).collect();

    /* detections: four rungs kept apart */
    let mut det_out: Vec<Det> = detections.iter().map(|d| {
        let id = d.at("id").text();
        let declared = cx.truth(id, "declared", cx.speakers("declared", "", None, ""), "");
        let deployed = cx.truth(id, "deployed", cx.speakers("deployed", "", None, ""), "");
        let fired = cx.truth(id, "fired", cx.speakers("fired", "", None, ""), "");
        let tests = cx.latest(id, "tested", "");
        let mut newest: Option<&Got> = None;
        for t in &tests { if newest.is_none() || t.at > newest.unwrap().at { newest = Some(t); } }
        let mut tested = unknown();
        let mut why = "testUnknown";
        if let Some(nw) = newest {
            tested.feeds = vec![nw.feed.clone()]; tested.proof = "claim";
            if nw.value.text() != "pass" { tested.state = "no"; why = "testFailed"; }
            else if as_of - nw.at > validation_days * 86400 { tested.state = "no"; why = "testStale"; }
            else { tested.state = "yes"; why = ""; }
        } else { let who = cx.speakers("tested", "", None, ""); if !who.is_empty() { tested = T { state: "no", proof: "silence", feeds: who, stale: false }; why = "neverTested"; } }
        let mut rung = 0;
        for (i, r) in [&declared, &deployed, &fired, &tested].iter().enumerate() { if r.state == "yes" { rung = i as i64 + 1; } }
        Det { id: id.to_string(), name: name_of(d), techniques: string_list(d.at("techniques")), reads: string_list(d.at("reads")), raw_t: d.at("techniques").clone(), raw_r: d.at("reads").clone(), scope: d.get("scope").cloned(),
            declared: link("declared", &declared, "", vec![], vec![]), deployed: link("deployed", &deployed, "", vec![], vec![]), fired: link("fired", &fired, "", vec![], vec![]), tested: link("tested", &tested, why, vec![], vec![]),
            last_tested: newest.map(|x| x.observed.clone()).unwrap_or_default(), rung, reading: Vec::new(), not_reading: Vec::new() }
    }).collect();

    /* assets */
    let mut gaps: Vec<Gap> = Vec::new();
    let mut dataset_gaps: Vec<Gap> = Vec::new();
    let mut asset_out: Vec<AssetO> = Vec::new();
    for a in assets {
        let id = a.at("id").text();
        let known = cx.truth(id, "exists", cx.speakers("exists", "", Some(a), "inside"), "inside");
        let owners = cx.latest(id, "owner", "");
        let od = cx.decided(id, "owner");
        let (mut names, mut owner_feeds): (Vec<String>, Vec<String>) = (Vec::new(), Vec::new());
        for o in &owners { push(&mut names, o.value.text()); push(&mut owner_feeds, &o.feed); }
        let (mut owner_state, mut owner_value) = ("unknown", String::new());
        if let Some(v) = od.and_then(|x| x.at("value").as_str()) { owner_state = "yes"; owner_value = v.to_string(); if names.len() > 1 { cx.disagree(id, "owner", &owners, true); } }
        else if names.len() > 1 { owner_state = "disputed"; cx.disagree(id, "owner", &owners, false); }
        else if names.len() == 1 { owner_state = "yes"; owner_value = names[0].clone(); }
        else { owner_feeds = cx.speakers("owner", "", Some(a), ""); if !owner_feeds.is_empty() { owner_state = "no"; } }
        let mut exposure: Vec<Expo> = Vec::new();
        fn on_ring<'e>(exposure: &'e mut Vec<Expo>, r: Ring) -> &'e mut Expo {
            let at = match exposure.iter().position(|e| e.ring == r.id) { Some(at) => at, None => { exposure.push(Expo { ring: r.id, axis: r.axis, rank: r.rank, outside: vec![], inside: vec![], routes: vec![] }); exposure.len() - 1 } };
            &mut exposure[at]
        }
        for c in claims {
            if c.at("subject").text() == id && c.at("attribute").text() == "exposure" {
                let outside = find(feeds, c.at("feed").text()).map(|f| f.at("vantage").text()) == Some("outside");
                let e = on_ring(&mut exposure, ring(c.at("value").text()));
                push(if outside { &mut e.outside } else { &mut e.inside }, c.at("feed").text());
            }
        }
        for r in &route_out { if r.to == id && r.exists != "no" { push(&mut on_ring(&mut exposure, ring(&r.ring)).routes, &r.id); } }
        for e in exposure.iter_mut() { sort_str(&mut e.outside); sort_str(&mut e.inside); sort_str(&mut e.routes); }
        exposure.sort_by(|x, y| if x.rank != y.rank { x.rank.cmp(&y.rank) } else { cmp_js(&x.ring, &y.ring) });
        let seen_outside = exposure.iter().any(|e| !e.outside.is_empty());
        let mut comps: Vec<String> = Vec::new();
        for c in claims { if c.at("subject").text() != id { continue; } let at = c.at("attribute").text(); if let Some(cut) = at.find(':') { if cut > 0 { push(&mut comps, &at[cut + 1..]); } } }
        sort_str(&mut comps);
        let mut emits_any = false;
        let mut telemetry = Vec::new();
        for c in &comps {
            let e = cx.truth(id, &format!("emits:{}", c), cx.speakers("emits", c, Some(a), ""), "");
            let k = cx.truth(id, &format!("collects:{}", c), cx.speakers("collects", c, Some(a), ""), "");
            if e.state == "yes" { emits_any = true; }
            telemetry.push((c.clone(), e.state, k.state));
        }
        let mut out = AssetO { id: id.to_string(), name: name_of(a), typ: text_of(a, "type"), boundary: text_of(a, "boundary"), refv: text_of(a, "ref"), known: link("exists", &known, "", vec![], vec![]), owner_state, owner_value, owner_feeds,
            exposure: exposure.clone(), seen_outside, telemetry, steps: Vec::new(), kind: String::new(), score: 0, depth: -1 };
        if seen_outside && known.state == "no" && owner_state != "yes" && !emits_any {
            let e0 = exposure.iter().find(|e| !e.outside.is_empty()).unwrap();
            out.kind = "unknownInside".to_string();
            gaps.push(Gap { id: format!("gap:{}:unknownInside", id), kind: "unknownInside", asset: id.to_string(), step: String::new(), technique: String::new(), link: "exposed", reason: String::new(), proof: known.proof, ring: e0.ring.clone(), rank: e0.rank,
                score: kind_weight("unknownInside") * ring_weight(e0.rank), feeds: merged(&e0.outside, &known.feeds), fired: false, rolled_up: false });
        }
        for e in &exposure {
            if !e.outside.is_empty() || (e.inside.is_empty() && e.routes.is_empty()) { continue; }
            let who = cx.speakers("exposure", &e.ring, Some(a), "outside");
            if !who.is_empty() {
                gaps.push(Gap { id: format!("gap:{}:missedOutside:{}", id, e.ring), kind: "missedOutside", asset: id.to_string(), step: String::new(), technique: String::new(), link: "exposed", reason: String::new(), proof: "silence", ring: e.ring.clone(), rank: e.rank,
                    score: kind_weight("missedOutside") * ring_weight(e.rank), feeds: merged(&who, &e.inside), fired: false, rolled_up: false });
            }
        }
        asset_out.push(out);
    }

    /* steps: the chain, and the first link that is not yes */
    let mut step_out: Vec<StepO> = Vec::new();
    for st in steps {
        let sid = st.at("id").text();
        let aid = st.at("asset").text();
        let a = find(assets, aid).unwrap();
        let ai = asset_out.iter().position(|x| x.id == aid).unwrap();
        let tech_id = st.at("technique").text();
        let tech = find(techniques, tech_id).unwrap();
        let raw = match st.get("needs") { Some(x) => string_list(x), None => string_list(tech.at("components")) };
        let mut needs: Vec<String> = Vec::new();
        for c in &raw { push(&mut needs, c); }
        sort_str(&mut needs);
        let mut links: Vec<L> = Vec::new();
        /* 1. exposed */
        let mut best: Option<Expo> = asset_out[ai].exposure.first().cloned();
        if let Some(rid) = st.get("route") {
            if let Some(vr) = route_out.iter().find(|r| r.id == rid.text()) {
                if vr.exists != "no" { let rr = ring(&vr.ring); if best.is_none() || rr.rank < best.as_ref().unwrap().rank { best = Some(Expo { ring: rr.id, axis: rr.axis, rank: rr.rank, outside: vec![], inside: vec![], routes: vec![vr.id.clone()] }); } }
            }
        }
        let ex = match &best {
            Some(e) => T { state: "yes", proof: "claim", feeds: merged(&e.outside, &e.inside), stale: false },
            None => { let who = cx.speakers("exposure", "", Some(a), ""); if !who.is_empty() { T { state: "no", proof: "silence", feeds: who, stale: false } } else { unknown() } }
        };
        links.push(link("exposed", &ex, if best.is_some() { "" } else { "noRing" }, vec![], vec![]));
        /* 2. emitted, 3. collected, 4. retained */
        let em = combine(&needs.iter().map(|c| (c.clone(), cx.truth(aid, &format!("emits:{}", c), cx.speakers("emits", c, Some(a), ""), ""))).collect::<Vec<_>>());
        links.push(link("emitted", &em.t, if needs.is_empty() { "noComponents" } else { "" }, em.yes.clone(), vec![]));
        let co = if em.t.state == "yes" { Some(combine(&em.yes.iter().map(|c| (c.clone(), cx.truth(aid, &format!("collects:{}", c), cx.speakers("collects", c, Some(a), ""), ""))).collect::<Vec<_>>())) } else { None };
        match &co { Some(c) => links.push(link("collected", &c.t, "", c.yes.clone(), vec![])), None => links.push(link("collected", &blocked(), "", vec![], vec![])) }
        let collected: Vec<String> = match &co { Some(c) if c.t.state == "yes" => c.yes.clone(), _ => Vec::new() };
        if !collected.is_empty() {
            let mut short = false;
            let mut parts: Vec<(String, T)> = Vec::new();
            for c in &collected {
                let attr = format!("retains:{}", c);
                let got = cx.latest(aid, &attr, "");
                let (mut ok, mut low) = (Vec::new(), Vec::new());
                for g in &got { if int(&g.value) >= retention_days { ok.push(g.feed.clone()); } else { low.push(g.feed.clone()); } }
                let r = if !ok.is_empty() && !low.is_empty() { cx.disagree(aid, &attr, &got, false); let mut all = ok.clone(); all.extend(low.iter().cloned()); sort_str(&mut all); T { state: "disputed", proof: "", feeds: all, stale: false } }
                    else if !ok.is_empty() { T { state: "yes", proof: "claim", feeds: ok, stale: cx.is_stale(&got) } }
                    else if !low.is_empty() { short = true; T { state: "no", proof: "claim", feeds: low, stale: false } }
                    else { let who = cx.speakers("retains", c, Some(a), ""); if !who.is_empty() { T { state: "no", proof: "silence", feeds: who, stale: false } } else { unknown() } };
                parts.push((c.clone(), r));
            }
            let re = combine(&parts);
            links.push(link("retained", &re.t, if re.t.state == "no" { if short { "shortRetention" } else { "noRetention" } } else { "" }, re.yes.clone(), vec![]));
        } else { links.push(link("retained", &blocked(), "", vec![], vec![])); }
        /* 5. detected */
        let (mut in_scope, mut reading): (Vec<String>, Vec<String>) = (Vec::new(), Vec::new());
        let mut any_for_technique = false;
        for d in det_out.iter_mut() {
            if !has(&d.techniques, tech_id) { continue; }
            any_for_technique = true;
            if !cx.covers(d.scope.as_ref(), a) { continue; }
            in_scope.push(d.id.clone());
            if d.reads.iter().any(|c| has(&collected, c)) { reading.push(d.id.clone()); push(&mut d.reading, aid); } else { push(&mut d.not_reading, aid); }
        }
        let mut live: Vec<String> = Vec::new();
        let mut why = "";
        let de: T;
        if collected.is_empty() { de = blocked(); }
        else if reading.is_empty() {
            if !in_scope.is_empty() { de = T { state: "no", proof: "claim", feeds: vec![], stale: false }; why = "readsMissing"; }
            else if any_for_technique { de = T { state: "no", proof: "claim", feeds: vec![], stale: false }; why = "outOfScope"; }
            else { let cat = cx.speakers("declared", "", None, ""); if !cat.is_empty() { de = T { state: "no", proof: "silence", feeds: cat, stale: false }; why = "noDetection"; } else { de = unknown(); why = "noCatalogue"; } }
        } else {
            let c = combine(&reading.iter().map(|id| { let o = det_out.iter().find(|d| &d.id == id).unwrap(); (id.clone(), T { state: o.deployed.state, proof: o.deployed.proof, feeds: o.deployed.feeds.clone(), stale: o.deployed.stale }) }).collect::<Vec<_>>());
            live = c.yes.clone();
            if c.t.state == "no" { why = "notDeployed"; } else if c.t.state == "unknown" { why = "deploymentUnknown"; }
            de = c.t;
        }
        links.push(link("detected", &de, why, vec![], if de.state == "yes" { live.clone() } else if !reading.is_empty() { reading.clone() } else { in_scope.clone() }));
        /* 6. validated */
        let mut fired = false;
        if !live.is_empty() {
            let mut first_why = String::new();
            let mut parts: Vec<(String, T)> = Vec::new();
            for id in &live {
                let o = det_out.iter().find(|d| &d.id == id).unwrap();
                if o.fired.state == "yes" { fired = true; }
                if o.tested.state == "no" && first_why.is_empty() { first_why = o.tested.reason.clone(); }
                parts.push((id.clone(), T { state: o.tested.state, proof: o.tested.proof, feeds: o.tested.feeds.clone(), stale: false }));
            }
            let va = combine(&parts);
            let reason = if va.t.state == "no" { first_why } else if va.t.state == "unknown" { "testUnknown".to_string() } else { String::new() };
            links.push(link("validated", &va.t, &reason, vec![], va.yes.clone()));
        } else { links.push(link("validated", &blocked(), "", vec![], vec![])); }
        /* the break and what kind of gap it is */
        let at = links.iter().position(|l| l.state != "yes");
        let mut kind = "covered";
        if let Some(i) = at {
            let bl = &links[i];
            if bl.link == "exposed" { kind = if bl.state == "no" { "notExposed" } else { "datasetGap" }; }
            else if bl.state == "unknown" { kind = "datasetGap"; }
            else if bl.state == "disputed" { kind = "disputed"; }
            else { kind = ["", "silent", "uncollected", "unretained", "unread", "unproven"][i]; }
        }
        let rank = best.as_ref().map(|e| e.rank).unwrap_or(-1);
        let mut score = kind_weight(kind) * ring_weight(rank);
        if kind == "unproven" && fired { score -= ring_weight(rank); }
        let ring_id = best.as_ref().map(|e| e.ring.clone()).unwrap_or_default();
        let depth = at.map(|i| i as i64).unwrap_or(LINKS.len() as i64);
        asset_out[ai].steps.push(sid.to_string());
        if asset_out[ai].depth < 0 || depth < asset_out[ai].depth { asset_out[ai].depth = depth; }
        if kind != "covered" && kind != "notExposed" {
            let bl = &links[at.unwrap()];
            let g = Gap { id: format!("gap:{}", sid), kind, asset: aid.to_string(), step: sid.to_string(), technique: tech_id.to_string(), link: bl.link, reason: bl.reason.clone(), proof: bl.proof, ring: ring_id.clone(), rank, score, feeds: bl.feeds.clone(), fired,
                rolled_up: asset_out[ai].kind == "unknownInside" };
            if kind == "datasetGap" { dataset_gaps.push(g); } else { gaps.push(g); }
        }
        step_out.push(StepO { id: sid.to_string(), technique: tech_id.to_string(), technique_name: match tech.at("name") { J::Str(t) => t.clone(), _ => tech_id.to_string() }, asset: aid.to_string(), route: text_of(st, "route"),
            from: J::Arr(st.at("from").arr().clone()), note: text_of(st, "note"), needs, break_at: at.map(|i| links[i].link).unwrap_or(""), links, depth, kind, ring: ring_id, rank, score, fired });
    }
    order(&mut gaps);
    order(&mut dataset_gaps);
    for a in asset_out.iter_mut() {
        if let Some(top) = gaps.iter().find(|g| g.asset == a.id) { a.kind = top.kind.to_string(); a.score = top.score; }
        else if a.steps.is_empty() { a.kind = if a.exposure.is_empty() { "notExposed".to_string() } else { String::new() }; }
        else { let dg = dataset_gaps.iter().any(|g| g.asset == a.id); a.kind = (if dg { "datasetGap" } else if a.exposure.is_empty() { "notExposed" } else { "covered" }).to_string(); }
    }
    for d in det_out.iter_mut() { sort_str(&mut d.reading); sort_str(&mut d.not_reading); }

    /* paths */
    let path_out: Vec<J> = paths.iter().map(|p| {
        let (mut first_seen, mut dark, mut list) = (-1i64, 0i64, Vec::new());
        for (i, sid) in p.at("steps").arr().iter().enumerate() {
            let st = step_out.iter().find(|x| x.id == sid.text()).unwrap();
            if st.depth >= 5 { if first_seen < 0 { first_seen = i as i64; } } else { dark += 1; }
            list.push(obj(vec![("id", s(&st.id)), ("kind", s(st.kind)), ("depth", n(st.depth)), ("asset", s(&st.asset)), ("technique", s(&st.technique))]));
        }
        obj(vec![("id", s(p.at("id").text())), ("name", s(&name_of(p))), ("description", s(&text_of(p, "description"))), ("ref", s(&text_of(p, "ref"))), ("steps", J::Arr(list)), ("firstSeen", n(first_seen)), ("dark", n(dark))])
    }).collect();

    /* feeds, counts */
    let feed_out: Vec<J> = feeds.iter().map(|f| {
        let fid = f.at("id").text();
        let (mut count, mut newest) = (0i64, String::new());
        for c in claims { if c.at("feed").text() == fid { count += 1; let o = c.at("observedAt").text(); if cmp_js(o, &newest) == Ordering::Greater { newest = o.to_string(); } } }
        let mut speaks: Vec<String> = Vec::new();
        for sp in f.at("speaksFor").arr() { push(&mut speaks, sp.at("attribute").text()); }
        let stale = !newest.is_empty() && as_of - stamp(&J::Str(newest.clone())) > stale_days * 86400;
        obj(vec![("id", s(fid)), ("name", s(&name_of(f))), ("class", s(f.at("class").text())), ("vantage", s(f.at("vantage").text())), ("claims", n(count)), ("newest", s(&newest)), ("speaksFor", strs(&speaks)), ("stale", b(stale))])
    }).collect();
    let mut counts: Vec<(String, i64)> = KINDS.iter().map(|k| (k.0.to_string(), 0)).collect();
    let mut bump = |kind: &str| { for c in counts.iter_mut() { if c.0 == kind { c.1 += 1; } } };
    for st in &step_out { bump(st.kind); }
    for g in &gaps { if g.step.is_empty() { bump(g.kind); } }
    let disagreements = cx.disagreements.borrow().clone();
    let summary = obj(vec![("assets", n(assets.len() as i64)), ("steps", n(steps.len() as i64)), ("detections", n(detections.len() as i64)), ("feeds", n(feeds.len() as i64)), ("claims", n(claims.len() as i64)), ("gaps", n(gaps.len() as i64)),
        ("datasetGaps", n(dataset_gaps.len() as i64)), ("disagreements", n(disagreements.len() as i64)), ("kinds", J::Obj(counts.into_iter().map(|(k, v)| (k, n(v))).collect()))]);
    obj(vec![
        ("version", s(VERSION)), ("contract", s(CONTRACT)), ("ok", b(true)), ("problems", J::Arr(vec![])), ("asOf", s(meta.at("asOf").text())),
        ("thresholds", obj(vec![("retentionDays", n(retention_days)), ("validationDays", n(validation_days)), ("staleDays", n(stale_days))])),
        ("rings", J::Arr(rings.iter().map(|r| obj(vec![("id", s(&r.id)), ("name", s(&r.name)), ("axis", s(&r.axis)), ("rank", n(r.rank)), ("core", b(r.core))])).collect())),
        ("feeds", J::Arr(feed_out)),
        ("assets", J::Arr(asset_out.iter().map(|a| obj(vec![("id", s(&a.id)), ("name", s(&a.name)), ("type", s(&a.typ)), ("boundary", s(&a.boundary)), ("ref", s(&a.refv)), ("known", link_json(&a.known)),
            ("owner", obj(vec![("state", s(a.owner_state)), ("value", s(&a.owner_value)), ("feeds", strs(&a.owner_feeds))])),
            ("exposure", J::Arr(a.exposure.iter().map(|e| obj(vec![("ring", s(&e.ring)), ("axis", s(&e.axis)), ("rank", n(e.rank)), ("outside", strs(&e.outside)), ("inside", strs(&e.inside)), ("routes", strs(&e.routes))])).collect())),
            ("rank", n(a.exposure.first().map(|e| e.rank).unwrap_or(-1))), ("ring", s(a.exposure.first().map(|e| e.ring.as_str()).unwrap_or(""))), ("seenOutside", b(a.seen_outside)),
            ("telemetry", J::Arr(a.telemetry.iter().map(|t| obj(vec![("component", s(&t.0)), ("emits", s(t.1)), ("collects", s(t.2))])).collect())),
            ("steps", strs(&a.steps)), ("kind", s(&a.kind)), ("score", n(a.score)), ("depth", n(a.depth))])).collect())),
        ("routes", J::Arr(route_out.iter().map(|r| obj(vec![("id", s(&r.id)), ("name", s(&r.name)), ("from", s(&r.from)), ("to", s(&r.to)), ("ring", s(&r.ring)), ("ref", s(&r.refv)), ("exists", s(r.exists)), ("feeds", strs(&r.feeds))])).collect())),
        ("steps", J::Arr(step_out.iter().map(|x| obj(vec![("id", s(&x.id)), ("technique", s(&x.technique)), ("techniqueName", s(&x.technique_name)), ("asset", s(&x.asset)), ("route", s(&x.route)), ("from", x.from.clone()), ("note", s(&x.note)),
            ("needs", strs(&x.needs)), ("links", J::Arr(x.links.iter().map(link_json).collect())), ("depth", n(x.depth)), ("breakAt", s(x.break_at)), ("kind", s(x.kind)), ("ring", s(&x.ring)), ("rank", n(x.rank)), ("score", n(x.score)), ("fired", b(x.fired))])).collect())),
        ("detections", J::Arr(det_out.iter().map(|d| obj(vec![("id", s(&d.id)), ("name", s(&d.name)), ("techniques", d.raw_t.clone()), ("reads", d.raw_r.clone()), ("declared", link_json(&d.declared)), ("deployed", link_json(&d.deployed)),
            ("fired", link_json(&d.fired)), ("tested", link_json(&d.tested)), ("lastTested", s(&d.last_tested)), ("rung", n(d.rung)), ("reading", strs(&d.reading)), ("notReading", strs(&d.not_reading))])).collect())),
        ("paths", J::Arr(path_out)), ("gaps", J::Arr(gaps.iter().map(gap_json).collect())), ("datasetGaps", J::Arr(dataset_gaps.iter().map(gap_json).collect())), ("disagreements", J::Arr(disagreements)), ("summary", summary),
        ("components", J::Arr(components.iter().map(|c| obj(vec![("id", s(c.at("id").text())), ("name", s(&name_of(c))), ("source", s(&text_of(c, "source")))])).collect())),
    ])
}

fn provenance(ds: &J, subject: &J) -> J {
    let problems = validate(ds);
    if !problems.is_empty() { return head(problems); }
    let base = |subject: &str, kind: &str, claims: Vec<J>, dec: Vec<J>| obj(vec![("version", s(VERSION)), ("contract", s(CONTRACT)), ("ok", b(true)), ("subject", s(subject)), ("kind", s(kind)), ("claims", J::Arr(claims)), ("adjudications", J::Arr(dec))]);
    let subject = match subject { J::Str(t) => t.as_str(), _ => return base("", "", vec![], vec![]) };
    let mut kind = "";
    for (list, k) in [("assets", "asset"), ("routes", "route"), ("detections", "detection")] { for x in ds.at(list).arr() { if x.at("id").text() == subject { kind = k; } } }
    let mut list: Vec<(String, String, usize, J)> = Vec::new();
    for (i, c) in ds.at("claims").arr().iter().enumerate() {
        if c.at("subject").text() != subject { continue; }
        let f = find(ds.at("feeds").arr(), c.at("feed").text()).unwrap();
        list.push((c.at("attribute").text().to_string(), c.at("observedAt").text().to_string(), i, obj(vec![("index", n(i as i64)), ("attribute", s(c.at("attribute").text())), ("value", c.at("value").clone()), ("feed", s(c.at("feed").text())),
            ("feedName", s(&name_of(f))), ("class", s(f.at("class").text())), ("vantage", s(f.at("vantage").text())), ("observedAt", s(c.at("observedAt").text())), ("evidence", c.get("evidence").cloned().unwrap_or(J::Null))])));
    }
    list.sort_by(|x, y| cmp_js(&x.0, &y.0).then(cmp_js(&x.1, &y.1)).then(x.2.cmp(&y.2)));
    let dec: Vec<J> = ds.at("adjudications").arr().iter().filter(|a| a.at("subject").text() == subject)
        .map(|a| obj(vec![("attribute", s(a.at("attribute").text())), ("value", a.at("value").clone()), ("author", s(a.at("author").text())), ("decidedAt", s(a.at("decidedAt").text())), ("note", s(&text_of(a, "note")))])).collect();
    base(subject, kind, list.into_iter().map(|x| x.3).collect(), dec)
}

pub fn run(request: &J) -> J {
    let unknown_op = || obj(vec![("version", s(VERSION)), ("contract", s(CONTRACT)), ("error", s("unknown operation"))]);
    if !request.is_obj() { return unknown_op(); }
    match request.at("op").text() {
        "none" => obj(vec![("version", s(VERSION)), ("contract", s(CONTRACT))]),
        "validate" => obj(vec![("version", s(VERSION)), ("contract", s(CONTRACT)), ("problems", J::Arr(validate(request.at("dataset"))))]),
        "analyze" => analyze(request.at("dataset")),
        "provenance" => provenance(request.at("dataset"), request.at("subject")),
        _ => unknown_op(),
    }
}

/* ---- the WebAssembly boundary: bytes in, bytes out, the caller frees both ---- */
#[no_mangle]
pub extern "C" fn koveraage_alloc(len: usize) -> *mut u8 { let mut v = Vec::<u8>::with_capacity(len.max(1)); let p = v.as_mut_ptr(); std::mem::forget(v); p }
#[no_mangle]
/// # Safety
/// `ptr` must come from `koveraage_alloc` or `koveraage_run` with this length.
pub unsafe extern "C" fn koveraage_free(ptr: *mut u8, len: usize) { drop(Vec::from_raw_parts(ptr, 0, len.max(1))); }
#[no_mangle]
/// # Safety
/// `ptr` must point at `len` bytes of UTF-8 JSON. The result is a 4-byte little-endian length followed by that many bytes of JSON.
pub unsafe extern "C" fn koveraage_run(ptr: *const u8, len: usize) -> *mut u8 {
    let input = std::slice::from_raw_parts(ptr, len);
    let answer = match std::str::from_utf8(input).ok().and_then(json::parse) { Some(req) => run(&req), None => obj(vec![("version", s(VERSION)), ("contract", s(CONTRACT)), ("error", s("the request is not JSON"))]) };
    let mut text = String::new();
    json::write(&answer, &mut text);
    let bytes = text.as_bytes();
    let total = bytes.len() + 4;
    let out = koveraage_alloc(total);
    std::ptr::copy_nonoverlapping((bytes.len() as u32).to_le_bytes().as_ptr(), out, 4);
    std::ptr::copy_nonoverlapping(bytes.as_ptr(), out.add(4), bytes.len());
    out
}
