# Checklist

Write one pipe row per item:

```text
id | Item | required or advisory
```

Only the id and the item are required. Ids must be unique across every `Ask` and `Checklist` in the file.

`muse open` saves ticks under `checklist:` in the file's endmatter. Every other render shows the saved ticks with the controls disabled.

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

See [example.mdx](example.mdx).
