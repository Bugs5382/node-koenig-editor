/*
MIT License

Copyright (c) 2026 Shane

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.
*/
// The placeholder is drawn beside the gutter element, not inside it, so the room for the "+" has
// to be given to it as well (#121). jsdom has no layout: these check that the shipped stylesheet
// reaches the mounted placeholder with the same padding as the text column.
import { cleanup, waitFor } from "@testing-library/react";
import { readFileSync } from "node:fs";
import path from "node:path";
import postcss from "postcss";
import { afterEach, describe, expect, it } from "vitest";

import { mount } from "./__utils__/mount";

afterEach(() => cleanup());

const css = readFileSync(path.resolve(import.meta.dirname, "../src/generated/koenig.css"), "utf8");

// Every rule of the shipped stylesheet that pads an element by the "+" gutter.
const gutterRules: postcss.Rule[] = [];
postcss.parse(css).walkDecls("padding-left", (declaration) => {
  if (declaration.value.includes("--kg-gutter"))
    gutterRules.push(declaration.parent as postcss.Rule);
});
const declared = (rule: postcss.Rule, prop: string) =>
  rule.nodes.find((node): node is postcss.Declaration => node.type === "decl" && node.prop === prop)
    ?.value;
const gutterRuleFor = (element: Element) =>
  gutterRules.find((rule) => element.matches(rule.selector));

const mountWithPlaceholder = async (text: string) => {
  const { view } = await mount({ editor: { placeholderText: text } });
  const placeholder = await waitFor(() => view.getByText(text));
  const column = view.container.querySelector("[data-kg-gutter]") as HTMLElement;
  return { column, placeholder, view };
};

describe("the placeholder and the plus button gutter", () => {
  it("is drawn beside the text column, so padding on the column never reaches it", async () => {
    const { column, placeholder } = await mountWithPlaceholder("Say something");
    expect(column.contains(placeholder)).toBe(false);
    expect(placeholder.parentElement).toBe(column.parentElement);
  });

  it("gets the same gutter padding as the text column", async () => {
    const { column, placeholder } = await mountWithPlaceholder("Say something");
    const forColumn = gutterRuleFor(column);
    const forPlaceholder = gutterRuleFor(placeholder);
    expect(forColumn).toBeDefined();
    expect(forPlaceholder).toBeDefined();
    expect(declared(forPlaceholder as postcss.Rule, "padding-left")).toBe(
      declared(forColumn as postcss.Rule, "padding-left"),
    );
    // The placeholder is min-width 100%: without border-box the padding would push it past the editor.
    expect(declared(forPlaceholder as postcss.Rule, "box-sizing")).toBe("border-box");
  });

  it("pads only the placeholder beside the gutter, nothing else in the editor", async () => {
    const { column, placeholder, view } = await mountWithPlaceholder("Say something");
    const padded = [...view.container.querySelectorAll("*")].filter((element) =>
      gutterRuleFor(element),
    );
    expect(padded).toEqual([column, placeholder]);
  });
});
