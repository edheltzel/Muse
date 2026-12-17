# Stat

A cell of `<Stats>`. A tone adds a top bar and a status chip with a word; a trend prints Up, Down or Flat after a hidden arrow.

## Props

<!-- props:start -->
| Prop | Type | Required |
| --- | --- | --- |
| `label` | string | yes |
| `value` | string \| number | yes |
| `delta` | string | no |
| `tone` | `"ok"` \| `"warn"` \| `"info"` \| `"stop"` \| `"neutral"` | no |
| `status` | string | no |
| `trend` | `"up"` \| `"down"` \| `"flat"` | no |

Children: none.
<!-- props:end -->

## Example

See [`example.mdx`](example.mdx). It is also the test fixture and part of the generated showcase.
