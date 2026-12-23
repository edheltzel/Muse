# DecisionMatrix

Write one row per option: name, then a score from 0 to 5 for each criterion in order. The weighted mean uses positive integer weights from 1 to 100 and displays up to two decimal places. Set `chosen` to an exact option name; the highest score is not automatically chosen.

## Props

<!-- props:start -->
| Prop | Type | Required |
| --- | --- | --- |
| `caption` | string | yes |
| `id` | string | no |
| `criteria` | object[] | yes |
| `chosen` | string | no |
| `options` | object[] | yes |

Children: pipe rows, or none when the props are given.
<!-- props:end -->

## Example

See [example.mdx](example.mdx).
