/* window.HOSEFIRST = 1: wait for the lantern with the hose in hand, window.REACT: frames until the water comes */
const CAT0 = BOT_SITE.cat;
BOT_SITE.cat = function* (g) { if (window.HOSEFIRST) { yield* B.truck('hose'); yield* B.walk(470); while (!g.site.flags.drop || !g.site.flags.drop.down) yield; for (let i = 0; i < (window.REACT || 60); i++) yield; yield* B.fight([470, 500, 430]); yield* B.wait(1); } yield* CAT0(g); };
