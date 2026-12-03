// A small JSON reader and writer for the koveraage engine. No dependencies.
// Copyright (c) 2026 Mehmet Yilmaz. PolyForm Noncommercial 1.0.0
// Objects keep their keys in the order they were read, so output order is the order the engine builds.

#[derive(Clone, Debug, PartialEq)]
pub enum J {
    Null,
    Bool(bool),
    Num(f64),
    Str(String),
    Arr(Vec<J>),
    Obj(Vec<(String, J)>),
}

static NULL: J = J::Null;
static EMPTY: Vec<J> = Vec::new();

impl J {
    /// The value under a key, or None when the key is absent. JavaScript's `x.key === undefined`.
    pub fn get(&self, key: &str) -> Option<&J> {
        match self {
            J::Obj(list) => {
                // a repeated key takes its last value, as JSON.parse does
                let mut found = None;
                for (k, v) in list { if k == key { found = Some(v); } }
                found
            }
            _ => None,
        }
    }
    pub fn at(&self, key: &str) -> &J { self.get(key).unwrap_or(&NULL) }
    pub fn is_obj(&self) -> bool { matches!(self, J::Obj(_)) }
    pub fn as_str(&self) -> Option<&str> { match self { J::Str(s) => Some(s.as_str()), _ => None } }
    /// A non-empty string, or "".
    pub fn text(&self) -> &str { match self { J::Str(s) => s.as_str(), _ => "" } }
    pub fn arr(&self) -> &Vec<J> { match self { J::Arr(a) => a, _ => &EMPTY } }
    pub fn as_arr(&self) -> Option<&Vec<J>> { match self { J::Arr(a) => Some(a), _ => None } }
    pub fn as_bool(&self) -> Option<bool> { match self { J::Bool(b) => Some(*b), _ => None } }
}

pub fn obj(pairs: Vec<(&str, J)>) -> J { J::Obj(pairs.into_iter().map(|(k, v)| (k.to_string(), v)).collect()) }
pub fn s(v: &str) -> J { J::Str(v.to_string()) }
pub fn n(v: i64) -> J { J::Num(v as f64) }
pub fn b(v: bool) -> J { J::Bool(v) }
pub fn strs(v: &[String]) -> J { J::Arr(v.iter().map(|x| J::Str(x.clone())).collect()) }

struct P<'a> { t: &'a [u8], i: usize }

pub fn parse(text: &str) -> Option<J> {
    let mut p = P { t: text.as_bytes(), i: 0 };
    let v = p.value(0)?;
    p.ws();
    if p.i == p.t.len() { Some(v) } else { None }
}

impl<'a> P<'a> {
    fn ws(&mut self) { while self.i < self.t.len() && matches!(self.t[self.i], b' ' | b'\n' | b'\r' | b'\t') { self.i += 1; } }
    fn lit(&mut self, word: &str, v: J) -> Option<J> {
        if self.t[self.i..].starts_with(word.as_bytes()) { self.i += word.len(); Some(v) } else { None }
    }
    fn value(&mut self, depth: usize) -> Option<J> {
        if depth > 200 { return None; }
        self.ws();
        match *self.t.get(self.i)? {
            b'n' => self.lit("null", J::Null),
            b't' => self.lit("true", J::Bool(true)),
            b'f' => self.lit("false", J::Bool(false)),
            b'"' => self.string().map(J::Str),
            b'[' => {
                self.i += 1;
                let mut out = Vec::new();
                self.ws();
                if self.t.get(self.i) == Some(&b']') { self.i += 1; return Some(J::Arr(out)); }
                loop {
                    out.push(self.value(depth + 1)?);
                    self.ws();
                    match self.t.get(self.i)? { b',' => self.i += 1, b']' => { self.i += 1; return Some(J::Arr(out)); } _ => return None }
                }
            }
            b'{' => {
                self.i += 1;
                let mut out = Vec::new();
                self.ws();
                if self.t.get(self.i) == Some(&b'}') { self.i += 1; return Some(J::Obj(out)); }
                loop {
                    self.ws();
                    let k = self.string()?;
                    self.ws();
                    if self.t.get(self.i) != Some(&b':') { return None; }
                    self.i += 1;
                    let v = self.value(depth + 1)?;
                    out.push((k, v));
                    self.ws();
                    match self.t.get(self.i)? { b',' => self.i += 1, b'}' => { self.i += 1; return Some(J::Obj(out)); } _ => return None }
                }
            }
            _ => self.number(),
        }
    }
    fn number(&mut self) -> Option<J> {
        let start = self.i;
        while self.i < self.t.len() && matches!(self.t[self.i], b'0'..=b'9' | b'-' | b'+' | b'.' | b'e' | b'E') { self.i += 1; }
        std::str::from_utf8(&self.t[start..self.i]).ok()?.parse::<f64>().ok().map(J::Num)
    }
    fn hex4(&mut self) -> Option<u32> {
        let h = std::str::from_utf8(self.t.get(self.i..self.i + 4)?).ok()?;
        self.i += 4;
        u32::from_str_radix(h, 16).ok()
    }
    fn string(&mut self) -> Option<String> {
        if self.t.get(self.i) != Some(&b'"') { return None; }
        self.i += 1;
        let mut out: Vec<u8> = Vec::new();
        loop {
            let c = *self.t.get(self.i)?;
            self.i += 1;
            match c {
                b'"' => return String::from_utf8(out).ok(),
                b'\\' => {
                    let e = *self.t.get(self.i)?;
                    self.i += 1;
                    let ch = match e {
                        b'"' => '"', b'\\' => '\\', b'/' => '/', b'b' => '\u{8}', b'f' => '\u{c}', b'n' => '\n', b'r' => '\r', b't' => '\t',
                        b'u' => {
                            let mut cp = self.hex4()?;
                            if (0xD800..0xDC00).contains(&cp) && self.t.get(self.i) == Some(&b'\\') && self.t.get(self.i + 1) == Some(&b'u') {
                                self.i += 2;
                                let lo = self.hex4()?;
                                if (0xDC00..0xE000).contains(&lo) { cp = 0x10000 + ((cp - 0xD800) << 10) + (lo - 0xDC00); } else { cp = 0xFFFD; }
                            }
                            char::from_u32(cp).unwrap_or('\u{FFFD}')
                        }
                        _ => return None,
                    };
                    let mut buf = [0u8; 4];
                    out.extend_from_slice(ch.encode_utf8(&mut buf).as_bytes());
                }
                _ => out.push(c),
            }
        }
    }
}

pub fn write(v: &J, out: &mut String) {
    match v {
        J::Null => out.push_str("null"),
        J::Bool(x) => out.push_str(if *x { "true" } else { "false" }),
        J::Num(x) => {
            if !x.is_finite() { out.push_str("null"); }
            else if x.fract() == 0.0 && x.abs() < 1e15 { out.push_str(&format!("{}", *x as i64)); }
            else { out.push_str(&format!("{}", x)); }
        }
        J::Str(t) => quote(t, out),
        J::Arr(a) => {
            out.push('[');
            for (i, x) in a.iter().enumerate() { if i > 0 { out.push(','); } write(x, out); }
            out.push(']');
        }
        J::Obj(o) => {
            out.push('{');
            for (i, (k, x)) in o.iter().enumerate() { if i > 0 { out.push(','); } quote(k, out); out.push(':'); write(x, out); }
            out.push('}');
        }
    }
}

fn quote(t: &str, out: &mut String) {
    out.push('"');
    for c in t.chars() {
        match c {
            '"' => out.push_str("\\\""),
            '\\' => out.push_str("\\\\"),
            '\n' => out.push_str("\\n"),
            '\r' => out.push_str("\\r"),
            '\t' => out.push_str("\\t"),
            c if (c as u32) < 0x20 => out.push_str(&format!("\\u{:04x}", c as u32)),
            c => out.push(c),
        }
    }
    out.push('"');
}
