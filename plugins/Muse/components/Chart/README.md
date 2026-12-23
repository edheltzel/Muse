# Chart

Use one to four series, each with a unique key and visible label. Every row needs a category at `x` and a numeric value for each series. Describe the takeaway in `summary`. The chart includes its own caption and data table.

## Props

<!-- props:start -->
| Prop | Type | Required |
| --- | --- | --- |
| `kind` | `"bar"` \| `"line"` | yes |
| `title` | string | yes |
| `summary` | string | yes |
| `x` | string | yes |
| `xLabel` | string | no |
| `series` | object[] | yes |
| `data` | object[] | yes |
| `prefix` | string | no |
| `suffix` | string | no |
| `decimals` | integer | no |
| `id` | string | no |

Children: none.
<!-- props:end -->

## Example

See [example.mdx](example.mdx).
