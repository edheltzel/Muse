# StatusChip

A short status word inline in text. Each tone has its own glyph and the label is printed, so the status reads without colour. In a `Table` or `StatusBoard` pipe row, write `[tone] label` instead.

## Props

<!-- props:start -->
| Prop | Type | Required |
| --- | --- | --- |
| `tone` | `"ok"` \| `"warn"` \| `"info"` \| `"stop"` \| `"neutral"` | yes |
| `label` | string | yes |

Children: none.
<!-- props:end -->

## Example

See [`example.mdx`](example.mdx). It is also the test fixture and part of the generated showcase.
