# Ask

Write one pipe row per question:

```text
id | Question | required or advisory | Option A; Option B
```

Only the id and the question are required. With options the reviewer picks one; without them the answer is free text. Ids must be unique across every `Ask` and `Checklist` in the file.

`muse open` saves answers under `answers:` in the file's endmatter. Every other render shows the saved answers with the controls disabled.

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
