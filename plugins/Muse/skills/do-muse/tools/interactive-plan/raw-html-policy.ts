import { parseFragment, serialize, type DefaultTreeAdapterTypes } from "parse5";

const ELEMENTS = new Set([
  "a", "abbr", "article", "aside", "b", "blockquote", "br", "button", "caption", "cite", "code", "col", "colgroup",
  "dd", "details", "div", "dl", "dt", "em", "fieldset", "figcaption", "figure", "footer", "h1", "h2", "h3", "h4",
  "h5", "h6", "header", "hr", "i", "img", "input", "kbd", "label", "legend", "li", "main", "mark", "meter", "nav",
  "ol", "optgroup", "option", "p", "pre", "progress", "s", "samp", "section", "select", "small", "span", "strong",
  "sub", "summary", "sup", "table", "tbody", "td", "template", "textarea", "tfoot", "th", "thead", "time", "tr", "u",
  "ul",
]);

const GLOBAL_ATTRIBUTES = new Set(["class", "dir", "hidden", "id", "lang", "role", "style", "tabindex", "title"]);

const ELEMENT_ATTRIBUTES: Readonly<Record<string, readonly string[]>> = {
  a: ["href", "rel", "target"],
  button: ["disabled", "name", "type", "value"],
  col: ["span"],
  colgroup: ["span"],
  details: ["open"],
  fieldset: ["disabled"],
  img: ["alt", "height", "src", "width"],
  input: ["checked", "disabled", "max", "min", "name", "placeholder", "readonly", "step", "type", "value"],
  label: ["for"],
  meter: ["high", "low", "max", "min", "optimum", "value"],
  ol: ["start", "type"],
  optgroup: ["disabled", "label"],
  option: ["disabled", "selected", "value"],
  progress: ["max", "value"],
  select: ["disabled", "multiple", "name"],
  td: ["colspan", "headers", "rowspan"],
  template: ["shadowrootmode"],
  textarea: ["cols", "disabled", "name", "placeholder", "readonly", "rows"],
  th: ["colspan", "headers", "rowspan", "scope"],
  time: ["datetime"],
};

const INPUT_TYPES = new Set(["button", "checkbox", "color", "date", "email", "number", "radio", "range", "reset", "search", "tel", "text", "time", "url"]);
const LINK_SCHEMES = new Set(["http", "https", "mailto", "tel"]);
const IMAGE_SCHEMES = new Set(["http", "https"]);
const DATA_IMAGE = /^data:image\/(?:png|gif|jpeg|webp);base64,[a-z0-9+/=]*$/i;
const FORBIDDEN_STYLE = /url\(|image-set\(|@import|expression\(|behavior|-moz-binding|javascript:|\\|\/\*|<|>/i;

function isElement(node: DefaultTreeAdapterTypes.Node): node is DefaultTreeAdapterTypes.Element {
  return "tagName" in node;
}

function urlViolation(element: string, attribute: string, value: string): string | undefined {
  const compact = value.replace(/[\u0000-\u0020\u007f-\u009f]/g, "");
  const scheme = compact.match(/^([a-z][a-z0-9+.-]*):/i)?.[1].toLowerCase();
  if (scheme === undefined) return undefined;
  if (element === "img" && scheme === "data" && DATA_IMAGE.test(compact)) return undefined;
  const allowed = element === "img" ? IMAGE_SCHEMES : LINK_SCHEMES;
  if (allowed.has(scheme)) return undefined;
  return `URL scheme '${scheme}:' in '${attribute}' on '${element}'`;
}

function walk(node: DefaultTreeAdapterTypes.Node, findings: Set<string>): void {
  if (isElement(node)) {
    const name = node.tagName;
    if (!ELEMENTS.has(name)) {
      findings.add(`element '${name}' is not allowed`);
    } else {
      const own = ELEMENT_ATTRIBUTES[name] ?? [];
      for (const { name: rawName, value } of node.attrs) {
        const attribute = rawName.toLowerCase();
        if (attribute.startsWith("on")) findings.add(`event handler attribute '${attribute}'`);
        else if (!GLOBAL_ATTRIBUTES.has(attribute) && !attribute.startsWith("aria-") && !own.includes(attribute)) {
          findings.add(`attribute '${attribute}' on '${name}' is not allowed`);
        } else if (attribute === "href" || attribute === "src") {
          const violation = urlViolation(name, attribute, value);
          if (violation) findings.add(violation);
        } else if (attribute === "style" && FORBIDDEN_STYLE.test(value)) {
          findings.add(`style attribute value '${value.slice(0, 40)}' is not allowed`);
        } else if (name === "input" && attribute === "type" && !INPUT_TYPES.has(value.toLowerCase())) {
          findings.add(`input type '${value}' is not allowed`);
        } else if (name === "template" && attribute === "shadowrootmode" && !["open", "closed"].includes(value.toLowerCase())) {
          findings.add(`shadowrootmode '${value}' is not allowed`);
        }
      }
    }
    if (name === "template") walk((node as DefaultTreeAdapterTypes.Template).content, findings);
  }
  if ("childNodes" in node) for (const child of node.childNodes) walk(child, findings);
}

function keepLeadingNewlines(node: DefaultTreeAdapterTypes.Node): void {
  if (isElement(node)) {
    if (node.tagName === "pre" || node.tagName === "textarea") {
      const first = node.childNodes[0];
      if (first && first.nodeName === "#text" && (first as DefaultTreeAdapterTypes.TextNode).value.startsWith("\n")) {
        (first as DefaultTreeAdapterTypes.TextNode).value = `\n${(first as DefaultTreeAdapterTypes.TextNode).value}`;
      }
    }
    if (node.tagName === "template") keepLeadingNewlines((node as DefaultTreeAdapterTypes.Template).content);
  }
  if ("childNodes" in node) for (const child of node.childNodes) keepLeadingNewlines(child);
}

export function serializeRawHtml(source: string): string {
  const fragment = parseFragment(source);
  keepLeadingNewlines(fragment);
  return serialize(fragment);
}

export function findRawHtmlViolations(source: string): string[] {
  const findings = new Set<string>();
  walk(parseFragment(source), findings);
  return [...findings];
}
