# Billing retry

We retry failed charges {~~three~>four~~}{#s1} times over {==five days==}{>>Is five enough for bank holidays?<<}{#c1}{>>Seven days covers long weekends. I will change it.<<}{id="c3" re="c1" by="AI" at="2026-12-14T15:06:00Z"}.

Notify the customer after the second failure.{>>Add an SCA re-authentication step.<<}{#c2}

---
comments:
  c1:
    by: ed
    at: "2026-12-14T15:02:00Z"
  c2:
    by: ed
    at: "2026-12-14T15:04:00Z"
    block: notify
    target: paragraph
suggestions:
  s1:
    by: ed
    at: "2026-12-14T15:03:00Z"
answers:
  window: 7 days
review:
  status: done-reviewing
  at: "2026-12-14T15:07:00Z"
