import { expect, test } from "bun:test";
import { renderPages } from "../plugins/Muse/skills/do-muse/tools/interactive-plan/render-page";

const render = (html: string) => renderPages({ source: '<Wireframe caption="Receipt" html={' + JSON.stringify(html) + '} />', format: "mdx", path: "receipt.mdx" });

test("the preview is isolated from surrounding markup on both surfaces", async () => {
  const pages = await render("</div><strong>Paid</strong><p>Thank you");
  for (const html of [pages.index, pages.staticExport]) expect(html).toContain('<div class="muse-wireframe" inert=""><strong>Paid</strong><p>Thank you</p></div>');
});

for (const html of ['<script>alert(1)</script>', '<button onclick="go()">Go</button>', '<a href="javascript:go()">Open</a>', '<template><iframe></iframe></template>']) {
  test("refuses " + html, async () => { await expect(render(html)).rejects.toThrow(/receipt.mdx:1:1 <Wireframe>: html/); });
}
