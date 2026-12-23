# Wireframe

Pass a static HTML fragment in `html` and describe the design in the caption. The document checks the shared HTML allowlist before parsing and serializing the fragment. The preview is inert; do not put live controls or essential text only inside it. Inline styles are blocked by the document CSP. Use Chart for data.

## Props

<!-- props:start -->
| Prop | Type | Required |
| --- | --- | --- |
| `id` | string | no |
| `caption` | string | yes |
| `html` | string | yes |

Children: none.
<!-- props:end -->

## Example

See [example.mdx](example.mdx).
