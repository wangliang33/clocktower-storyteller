# 钟楼说书人界面

Mode: operate. The private grimoire pairs a seating map with a separate ledger. Notes never float above the seats.

Palette: paper #f4f1e9, forest #244c40, ink #263b35, copper #ad7641. Blue marks townsfolk, muted red marks minions and demons; text and labels also communicate categories.

Layout: header actions, match controls, central seating, right-hand ledger. At narrow widths the controls become a strip and the ledger follows the board. Crowded circles fall back to a grid.

Typography: Songti for book headings, PingFang/Microsoft YaHei for operations. Numeric timer uses tabular figures. Buttons use authored SVG line icons.

States: selected seat, current night action, completed action, dead player with or without vote, private/public mode, confirmation, import error and local save error. Consequential actions are logged and reversible.

Motion: short state transitions only; reduced-motion respected. No decorative background imagery or external font dependency.

Review: desktop renders, responsive overflow, seat separation, note placement, explicit role-change records and public/private boundary verified. Mechanical cream-palette warning is intentional for the field-journal direction; progress-width transition and dark chromatic toast shadow are removed.
