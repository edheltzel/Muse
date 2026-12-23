# Table

Rows and columns of data. Write it as pipe rows between the tags (the first row is the header, `[tone] label` cells become status chips, `\\|` and `\\[` stay literal), or with `columns` and `rows` props. The caption is required. Every row has one cell per column. Numbers align right with `align`. A cell may be `{ chip: { tone, label } }`.

## Props

<!-- props:start -->
| Prop | Type | Required |
| --- | --- | --- |
| `columns` | string[] | yes |
| `rows` | ((string \| number \| object)[])[] | yes |
| `caption` | string | yes |
| `rowHeaders` | boolean | no |
| `align` | (`"left"` \| `"center"` \| `"right"`)[] | no |
| `id` | string | no |

Children: pipe rows, or none when the props are given.
<!-- props:end -->

## Example

See [`example.mdx`](example.mdx). It is also the test fixture and part of the generated showcase.
