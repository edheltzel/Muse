# Figure

Wraps an image or diagram. The caption is required and reads "Figure N" from a counter. An explicit `number` is not shown yet under the page CSP (S2-05).

## Props

<!-- props:start -->
| Prop | Type | Required |
| --- | --- | --- |
| `caption` | string | yes |
| `number` | integer | no |
| `id` | string | no |

Children: Markdown.
<!-- props:end -->

## Example

See [`example.mdx`](example.mdx). It is also the test fixture and part of the generated showcase.
