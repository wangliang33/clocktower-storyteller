# 钟楼说书人界面

Mode: operate. The private grimoire pairs a seating map with a separate ledger. Notes never float above the seats.

World: a private study. Navy #162338 frames silver paper #eff0ee; restrained champagne #d5bb88 marks primary actions on the shell. Day content uses ink #263243, night content uses paper #101925 and text #e9edf0. Blue marks townsfolk, muted red marks minions and demons; text and labels also communicate categories.

Layout: header actions, match controls, central seating, right-hand ledger. At narrow widths the controls become a strip and the ledger follows the board. Crowded circles fall back to a grid.

Typography: locally bundled Noto Serif SC subsets for book headings, Songti fallback for other characters; PingFang/Microsoft YaHei for operations. Numeric timer uses tabular figures. Buttons use authored SVG line icons. Font files and OFL are packaged, and the offline edition embeds the fonts.

States: selected seat, current night action, completed action, dead player with or without vote, private/public mode, confirmation, import error and local save error. Consequential actions are logged and reversible.

Motion: one restrained home entrance and short state transitions; reduced-motion respected. No decorative background imagery or external font dependency. Controls share focus, selection, field, dialog and hover tokens. Home uses two facing sections; mobile stacks them without losing any tools.

Review: desktop and mobile day/night renders, responsive overflow, seat separation, note placement, explicit role-change records and public/private boundary. Seat geometry follows actual card dimensions; linked labels separate original and acquired/retained roles, full names remain in accessible labels and titles. Crowded seats become a compact scrollable grid. Tea-party controls are grouped by player. Business rules and saved-game format remain independent of the design layer in design.css.
