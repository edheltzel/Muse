import { defineComponent } from "../define";
import board from "../StatusBoard/schema";

export default defineComponent({
  name: "PlanSummary",
  family: "recipe",
  summary: "Headline figures with a short explanation.",
  props: board.props,
  children: "markdown",
  block: true,
});
