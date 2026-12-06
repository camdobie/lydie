import { describe, expect, test } from "bun:test";

import { parse, schema, serialize } from "./index";

const round = (md: string) => serialize(parse(md).doc).trimEnd();

function marksOf(md: string) {
  const p = parse(md).doc.firstChild!;
  const out: [string, string[]][] = [];
  p.forEach((n) =>
    out.push([n.text ?? n.type.name, n.marks.map((m) => `${m.type.name}:${m.attrs.color ?? ""}`)]),
  );
  return out;
}

describe("coloured text", () => {
  test("a plain highlight stays ==text==", () => {
    expect(marksOf("a ==hi== b")).toEqual([
      ["a ", []],
      ["hi", ["highlight:"]],
      [" b", []],
    ]);
    expect(round("a ==hi== b")).toBe("a ==hi== b");
  });

  test("a coloured highlight reads and writes as <mark>", () => {
    const md = 'a <mark style="background: #CB912F40;">hi</mark> b';
    expect(marksOf(md)[1]).toEqual(["hi", ["highlight:#CB912F40"]]);
    expect(round(md)).toBe(md);
  });

  test("text colour reads and writes as <span>", () => {
    const md = 'a <span style="color: #D44C47;">red **bold**</span> b';
    expect(marksOf(md).slice(1, 3)).toEqual([
      ["red ", ["textColor:#D44C47"]],
      ["bold", ["bold:", "textColor:#D44C47"]],
    ]);
    expect(round(md)).toBe(md);
  });

  test("both at once", () => {
    const md = '<mark style="background: #CB912F40;"><span style="color: #337EA9;">x</span></mark>';
    expect(marksOf(md)[0]![1].sort()).toEqual(["highlight:#CB912F40", "textColor:#337EA9"]);
    expect(round(md)).toBe(md);
  });

  test("other HTML and unclosed tags stay as written", () => {
    for (const md of [
      'a <mark style="background: red;">x</mark>',
      'a <span style="color: #fff;">open',
      "a <mark>x</mark>",
    ]) {
      expect(round(md)).toBe(md);
      expect(JSON.stringify(parse(md).doc.toJSON())).not.toContain("textColor");
    }
  });

  test("a colour that is not a hex value is not written into HTML", () => {
    const text = schema.text("x", [schema.marks.textColor.create({ color: 'red" onclick="x' })]);
    const doc = schema.nodes.doc.create(null, schema.nodes.paragraph.create(null, text));
    expect(serialize(doc).trim()).toBe("x");
  });
});
