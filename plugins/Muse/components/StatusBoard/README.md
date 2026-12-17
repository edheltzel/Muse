# StatusBoard

A recipe built on `Stats` and `Stat`. Write one pipe row per number:

```text
Label | Value | [tone] Status | Note
```

Only Label and Value are required. The status cell must start with a tone (`ok`, `warn`, `info`, `stop`, `neutral`); the note is printed under the value.

## Props

<!-- props:start -->
| Prop | Type | Required |
| --- | --- | --- |
| `label` | string | yes |
| `items` | object[] | yes |
| `id` | string | no |

Children: pipe rows, or none when the props are given.
<!-- props:end -->

## Example

See [`example.mdx`](example.mdx). It is also the test fixture and part of the generated showcase.
