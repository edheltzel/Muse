# RiskRegister

Use one row per risk: risk name, likelihood chip, impact chip and mitigation. Both chips need a visible label. Do not include a header row.

## Props

<!-- props:start -->
| Prop | Type | Required |
| --- | --- | --- |
| `caption` | string | yes |
| `id` | string | no |
| `risks` | object[] | yes |

Children: pipe rows, or none when the props are given.
<!-- props:end -->

## Example

See [example.mdx](example.mdx).
