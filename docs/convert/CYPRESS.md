# Convert Cypress tests to Testrix JSON

| Cypress | Testrix |
|---|---|
| `cy.visit` / open app | `{ "action": "launch" }` |
| `cy.get("[data-testid=x]").click()` | `{ "action": "tap", "testID": "x" }` |
| `cy.get("[data-testid=x]").type("v")` | `{ "action": "type", "testID": "x", "text": "v" }` |
| `cy.get("[data-testid=x]").should("be.visible")` | `{ "action": "expectVisible", "testID": "x" }` |
| `cy.scrollTo` | `{ "action": "scroll", "direction": "down" }` |

Use the mobile `testID`, not the web `data-testid`, when they differ. Drop browser-only commands such as cookies, localStorage, and viewport changes.
