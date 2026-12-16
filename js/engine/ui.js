/* ============================================================
   UI — hearts, mana, toasts, banners, and the pause menu
   (which is where you switch forms, read quests, and MIX
   abilities between forms).

   HOW TEXT STAYS SHARP: the game world draws on a tiny 320x180
   canvas that gets stretched big (that's what makes the pixels
   chunky). Text stretched like that turns to mush — so all text
   and HUD draw on a SECOND canvas (#ui) that is the full size
   of your screen. Same coordinates, sharp letters.
   ============================================================ */

"use strict";

G.ui = (() => {
  const manaCost = ab => G.abilityManaCost ? G.abilityManaCost(ab) : ab.mana;
  const keepsakeArtNote = ab => G.activeKeepsake?.()?.id === 'lodestone' && (ab.style === 'melee' || ab.style === 'area')
    ? "Atlas's Lodestone: +1 to matching wards." : G.activeKeepsake?.()?.id === 'ember' && ab.style === 'area' && ab.mana > 0
    ? "Mallow's Ember: snuff one nearby hostile shot." : ab.style !== 'chain' ? ''
    : G.activeKeepsake?.()?.id === 'spindle' ? "Tess's Spindle: +1 nearby foe."
    : G.activeKeepsake?.()?.id === 'clapper' ? "Bongle's Clapper: 3+ foes return 1 extra mana." : '';
  const recoverySeconds = ab => Math.round((G.abilityCooldown ? G.abilityCooldown(ab) : ab.cooldown) * 100) / 100;
  const toasts = [];           // {text, t, dur, visible}
  let bannerData = null;       // {title, sub, t}
  const dialogueQueue = [];    // deliberate, player-advanced story text
  let dialogueData = null;     // {speaker, text, accent, shown, age, onClose}
  let dialoguePointerAdvance = false;
  let dialoguePointerChoice = null, dialogueChoiceBounds = [];
  let menuOpen = false;
  let workshopOpen = false;
  let btnCache = "";

  /* ---------- the full-resolution overlay canvas ---------- */
  const uiCanvas = document.getElementById("ui");
  const uiCtx = uiCanvas.getContext("2d");
  let uiScale = 4;
  let statusBounds = null; // Current-frame status placement, never saved.
  let rewardCue = null;
  let feedbackBounds = [];
  let bossHeaderBounds = null, wardHintBounds = null, starBounds = null;

  const FONT_HEAD = G.text.family;
  const FONT_BODY = G.text.family;

  // Dialogue sits above the touch controls while it is open, making the
  // entire game view one large, comfortable "continue" target on iPad.
  uiCanvas.addEventListener("pointerdown", (event) => {
    if (!dialogueData) return;
    event.preventDefault();
    if (dialogueData.offerActive) {
      const rect=uiCanvas.getBoundingClientRect();
      const x=(event.clientX-rect.left)*G.W/rect.width,y=(event.clientY-rect.top)*G.H/rect.height;
      const choice=dialogueChoiceBounds.findIndex(b=>x>=b.x&&x<=b.x+b.w&&y>=b.y&&y<=b.y+b.h);
      if(choice>=0)dialoguePointerChoice=choice;
    } else dialoguePointerAdvance = true;
    if (G.sfx && G.sfx.ensure) G.sfx.ensure();
  });

  function resizeOverlay() {
    const gameCanvas = document.getElementById("game");
    const rect = gameCanvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    uiCanvas.width = Math.max(1, Math.round(rect.width * dpr));
    uiCanvas.height = Math.max(1, Math.round(rect.height * dpr));
    uiCanvas.style.left = rect.left + "px";
    uiCanvas.style.top = rect.top + "px";
    uiCanvas.style.width = rect.width + "px";
    uiCanvas.style.height = rect.height + "px";
    uiScale = uiCanvas.width / G.W;
  }

  /* ---------- toasts & banners ---------- */
  function toast(text, dur) {
    // don't stack the exact same message
    if (toasts.length && toasts[toasts.length - 1].text === text) return;
    toasts.push({ text, t: 0, dur: dur || 2, visible: false });
    if (toasts.length > 3) toasts.shift();
  }

  function banner(title, sub) {
    bannerData = { title, sub: sub || "", t: 0, visible: false };
  }

  function setDialogueCapture(active) {
    uiCanvas.style.pointerEvents = active ? "auto" : "none";
    uiCanvas.style.zIndex = active ? "15" : "5";
  }

  function showNextDialogue() {
    dialogueData = dialogueQueue.shift() || null;
    dialoguePointerAdvance = false;
    dialoguePointerChoice = null;dialogueChoiceBounds = [];
    if (dialogueData) {
      dialogueData.shown = 0;
      dialogueData.age = 0;
      setDialogueCapture(true);
      if (G.sfx && G.sfx.play) G.sfx.play("menu");
    } else {
      setDialogueCapture(false);
    }
  }

  function dialogue(speaker, text, options) {
    const opts = options || {};
    dialogueQueue.push({
      speaker: String(speaker || ""),
      text: String(text || ""),
      accent: opts.accent || "#ffcd75",
      onClose: typeof opts.onClose === "function" ? opts.onClose : null,
      offer: opts.offer && typeof opts.offer.onAccept === "function" ? opts.offer : null,
    });
    if (!dialogueData) showNextDialogue();
  }

  function advanceDialogue() {
    if (!dialogueData || dialogueData.age < 0.12) return;
    if (dialogueData.shown < dialogueData.text.length) {
      dialogueData.shown = dialogueData.text.length;
      dialogueData.age = 0;
      if (G.sfx && G.sfx.play) G.sfx.play("menu");
      return;
    }
    if (dialogueData.offer && !dialogueData.offerActive) {
      dialogueData.offerActive=true;
      dialogueData.text=String(dialogueData.offer.prompt||"Would you like to help?");
      dialogueData.shown=dialogueData.text.length;dialogueData.age=0;
      dialoguePointerAdvance=false;dialoguePointerChoice=null;dialogueChoiceBounds=[];
      G.input.clearTaps();return;
    }
    const finished = dialogueData;
    dialogueData = null;
    if (finished.onClose) finished.onClose();
    if (!dialogueData) showNextDialogue();
  }

  function answerDialogueOffer(accepted) {
    const finished=dialogueData;
    dialogueData=null;dialoguePointerChoice=null;dialogueChoiceBounds=[];
    G.input.clearTaps();
    if(accepted)finished.offer.onAccept();
    else if(typeof finished.offer.onDefer==="function")finished.offer.onDefer();
    if(finished.onClose)finished.onClose();
    if(!dialogueData)showNextDialogue();
  }

  function drawDialogueChoices(c,d,x,y,w,paper) {
    const gap=5,buttonW=(w-gap)/2;
    dialogueChoiceBounds=[{x,y,w:buttonW,h:22},{x:x+buttonW+gap,y,w:buttonW,h:22}];
    const labels=["I'll help","Maybe later"];
    c.font=`600 10px ${FONT_BODY}`;
    dialogueChoiceBounds.forEach((b,i)=>{
      c.fillStyle=paper?"#94734e":"#43536b";c.fillRect(b.x,b.y,b.w,b.h);
      c.fillStyle=paper?"#f8edcd":"#f4f4f4";
      const key=G.input.isTouch?"":G.input.hasGamepad?(i?"B · ":"A · "):(i?"ESC · ":"ENTER · ");
      const label=key+labels[i];c.fillText(label,b.x+(b.w-c.measureText(label).width)/2,b.y+6);
    });
  }

  const fieldQuiet={map:null,x:0,y:0,t:0};
  function update(dt) {
    const p=G.state?.player;
    if(p){
      const moved=fieldQuiet.map!==G.state.mapId || Math.hypot(p.x-fieldQuiet.x,p.y-fieldQuiet.y)>.25 || Math.hypot(G.input.vec?.x||0,G.input.vec?.y||0)>.1;
      fieldQuiet.t=moved?0:fieldQuiet.t+dt;
      fieldQuiet.map=G.state.mapId;fieldQuiet.x=p.x;fieldQuiet.y=p.y;
    }
    for (let i = toasts.length - 1; i >= 0; i--) {
      // Standard field notices get reading time only while actually displayed.
      // The paper HUD retains its existing deliberately hidden toast expiry.
      if (toasts[i].visible || G.state?.mapDef?.openingLandscape) toasts[i].t += dt;
      toasts[i].visible = false;
      if (toasts[i].t > toasts[i].dur) toasts.splice(i, 1);
    }
    if (bannerData) {
      if (bannerData.visible || G.state?.mapDef?.openingLandscape) bannerData.t += dt;
      bannerData.visible = false;
      if (bannerData.t > 3.2) bannerData = null;
    }
    if (G.state && G.state.masteryHudPulse > 0)
      G.state.masteryHudPulse = Math.max(0, G.state.masteryHudPulse - dt);
    if (dialogueData) {
      dialogueData.age += dt;
      if(dialogueData.offerActive){
        const decline=G.input.tapped("swap")||G.input.tapped("back")||G.input.tapped("pause");
        const accept=G.input.tapped("a")||G.input.tapped("interact");
        const choice=dialoguePointerChoice;dialoguePointerChoice=null;
        if(dialogueData.age>=.12&&(choice!==null||accept||decline))answerDialogueOffer(choice!==null?choice===0:accept&&!decline);
      }else{
        dialogueData.shown = Math.min(
          dialogueData.text.length,
          dialogueData.shown + dt * 48
        );
        const action = dialoguePointerAdvance ||
          ["a", "b", "c", "swap", "map", "pause", "interact"].some((button) => G.input.tapped(button));
        dialoguePointerAdvance = false;
        if (action) advanceDialogue();
      }
    }
    syncButtons();
  }

  function wrapText(c, text, maxW) {
    const words = text.split(" ");
    const lines = [];
    let line = "";
    for (const word of words) {
      const test = line ? line + " " + word : word;
      if (c.measureText(test).width > maxW && line) {
        lines.push(line);
        line = word;
      } else {
        line = test;
      }
    }
    if (line) lines.push(line);
    return lines;
  }

  function fitText(c, text, maxW) {
    if (c.measureText(text).width <= maxW) return text;
    let out = text;
    while (out.length > 4 && c.measureText(out + "…").width > maxW) out = out.slice(0, -1);
    return out + "…";
  }

  function drawDialogue(c) {
    if (!dialogueData) return;
    const d = dialogueData;
    if (G.drawOpeningDialogue && G.drawOpeningDialogue(c, d, wrapText)) return;
    const visible = d.text.slice(0, Math.floor(d.shown));
    const boxX = 7;
    const boxW = G.W - 14;

    c.font = `600 11px ${FONT_BODY}`;
    const inset = G.drawDialoguePortrait ? 56 : 9;
    const textWidth = boxW - inset - 9;
    const allLines = wrapText(c, d.text, textWidth);
    const visibleLines = wrapText(c, visible, textWidth);
    const lineCount = Math.max(1, allLines.length);
    const boxH = Math.max(G.drawDialoguePortrait ? 55 : 0, 30 + lineCount * 13) + (d.offerActive?28:0);
    const boxY = G.H - boxH - 7;

    c.fillStyle = "rgba(12,14,25,0.48)";
    c.fillRect(0, 0, G.W, G.H);
    c.fillStyle = "#0f101b";
    c.fillRect(boxX + 3, boxY + 3, boxW, boxH);
    c.fillStyle = "rgba(26,28,44,0.98)";
    c.fillRect(boxX, boxY, boxW, boxH);
    c.fillStyle = d.accent;
    c.fillRect(boxX, boxY, boxW, 2);
    c.fillRect(boxX, boxY + boxH - 2, boxW, 2);
    c.fillRect(boxX, boxY, 2, boxH);
    c.fillRect(boxX + boxW - 2, boxY, 2, boxH);

    c.font = `800 6.5px ${FONT_HEAD}`;
    c.fillStyle = d.accent;
    c.fillText(fitText(c, d.speaker.toUpperCase(), textWidth), boxX + inset, boxY + 7);
    if (G.drawDialoguePortrait) G.drawDialoguePortrait(c, d.speaker, boxX + 8, boxY + 9, 39);

    c.font = `600 11px ${FONT_BODY}`;
    c.fillStyle = "#f4f4f4";
    let y = boxY + 20;
    for (const line of visibleLines) {
      c.fillText(line, boxX + inset, y);
      y += 13;
    }

    if(d.offerActive)drawDialogueChoices(c,d,boxX+inset,boxY+boxH-29,textWidth,false);
    else if (d.shown >= d.text.length) {
      const prompt = G.input.isTouch ? "TAP TO CONTINUE" : G.input.hasGamepad ? "A  CONTINUE" : "SPACE / ENTER";
      c.font = `800 6.5px ${FONT_HEAD}`;
      const promptW = c.measureText(prompt).width;
      c.fillStyle = "#94b0c2";
      c.fillText(prompt, boxX + boxW - promptW - 11, boxY + boxH - 9);
      const blink = Math.floor((d.age || 0) * 3) % 2 === 0;
      if (blink) {
        c.fillStyle = d.accent;
        c.fillRect(boxX + boxW - 8, boxY + boxH - 10, 3, 3);
        c.fillRect(boxX + boxW - 7, boxY + boxH - 7, 1, 1);
      }
    }
  }

  function drawLocationChip(c, cam) {
    const s = G.state;
    const name = s.mapDef && s.mapDef.name ? s.mapDef.name : s.mapId;
    const touch = G.input.isTouch;
    c.font = `800 ${touch ? 6.5 : 7}px ${FONT_HEAD}`;
    const label = touch ? name.toUpperCase() : name;
    const w = c.measureText(label).width + 8;
    const x = Math.round(G.W / 2 - w / 2);
    if (fieldPanelBlocked(cam, x, 5, w, 11)) return;
    c.fillStyle = "rgba(26,28,44,0.72)";
    c.fillRect(x, 5, w, 11);
    c.fillStyle = touch ? "#73eff7" : "#c8d8e0";
    c.fillText(label, Math.round(G.W / 2 - w / 2) + 4, 8);
  }

  function drawWayfinderHint(c) {
    if (!G.nearWayfinderPost || !G.nearWayfinderPost()) return;
    const label = G.input.isTouch ? "🧭 TAP MAP TO TRAVEL" :
      G.input.hasGamepad ? "🧭 VIEW · WAYFINDER MAP" : "🧭 M · WAYFINDER MAP";
    c.font = `800 6.5px ${FONT_HEAD}`;
    const w = c.measureText(label).width + 10;
    const x = Math.round((G.W - w) / 2);
    const y = G.H - 16;
    c.fillStyle = "rgba(26,28,44,0.86)";
    c.fillRect(x, y, w, 11);
    c.fillStyle = "#73eff7";
    c.fillRect(x, y, w, 1);
    c.fillStyle = "#f4f4f4";
    c.fillText(label, x + 5, y + 3);
  }

  function drawNpcChatter(c, cam) {
    if (dialogueData || G.state.bossCutscene ||
        G.state.enemies.some(e => e.def.miniboss && e.bossEngaged && !e.dead)) return;
    if(fieldQuiet.t<.45)return;
    const p = G.state.player;
    const active = (G.state.npcs || []).filter((npc) => npc.bubble &&
      npc.bubble.delay <= 0 && npc.bubble.t > 0 &&
      G.util.dist(npc.x, npc.y, p.x, p.y) < 125)
      .slice(0, 1);
    const placed = [];
    for (const npc of active) {
      const bubble = npc.bubble;
      const speaker = npc.ambientOnly ? "RESIDENT" : String(npc.def.name || "NEARBY").toUpperCase();
      c.font = `600 9px ${FONT_BODY}`;
      const lines = wrapText(c, bubble.text, 86);
      let width = Math.max(c.measureText(speaker).width + 12, 36);
      for (const line of lines) width = Math.max(width, c.measureText(line).width + 12);
      width = Math.min(98, width);
      const height = 13 + lines.length * 9;
      let x = Math.round(G.util.clamp(npc.x - cam.x - width / 2, 4, G.W - width - 4));
      const headGap = npc.def.sprite && npc.def.sprite.integratedEquipment && G.spriteMetrics ? Math.max(23, G.spriteMetrics(npc.def.sprite).h + 7) : 23;
      let y = Math.round(G.util.clamp(npc.y - cam.y - height - headGap, 37, G.H - height - 34));
      for (const other of placed) {
        const overlaps = x < other.x + other.w + 3 && x + width + 3 > other.x &&
          y < other.y + other.h + 3 && y + height + 3 > other.y;
        if (overlaps) y = Math.max(37, other.y - height - 4);
      }
      // A top-edge clamp or stacked bubble may cover the speaking character.
      if (npc.def.sprite && npc.def.sprite.integratedEquipment && G.spriteMetrics) {
        const body = G.spriteMetrics(npc.def.sprite), nx = npc.x - cam.x, ny = npc.y - cam.y;
        if (x < nx + body.w / 2 + 2 && x + width + 2 > nx - body.w / 2 - 2 &&
            y < ny + 2 && y + height + 5 > ny - body.h - 2) continue;
      }
      // Incidental speech must not hide a traveller beneath a nearby speaker.
      // Include the tail and shadow; the bubble timer continues normally.
      const sprite = G.forms[G.state.formId] && G.forms[G.state.formId].sprite;
      const metrics = sprite && G.spriteMetrics ? G.spriteMetrics(sprite) : { w: 24, h: 28 };
      const px = p.x - cam.x, py = p.y - cam.y;
      const halfWidth = Math.max(12, metrics.w / 2) + 2;
      const bodyHeight = Math.max(28, metrics.h) + 2;
      if (x < px + halfWidth && x + width + 2 > px - halfWidth &&
          y < py + 4 && y + height + 5 > py - bodyHeight) continue;
      if (statusOverlaps(x, y, width + 2, height + 5)) continue;
      if (rewardCue && x < rewardCue.x + rewardCue.w && x + width + 2 > rewardCue.x &&
          y < rewardCue.y + rewardCue.h && y + height + 5 > rewardCue.y) continue;
      if (feedbackOverlaps(x, y, width + 2, height + 5)) continue;
      placed.push({ x, y, w: width, h: height });

      const remaining = Math.min(bubble.duration || 2.25, bubble.t);
      c.globalAlpha = Math.min(1,(fieldQuiet.t-.45)/.2,remaining/.28);
      c.fillStyle = "rgba(15,16,27,0.94)";
      c.fillRect(x + 2, y + 2, width, height);
      c.fillStyle = "rgba(244,244,244,0.97)";
      c.fillRect(x, y, width, height);
      const accent = (npc.def.sprite && npc.def.sprite.palette && npc.def.sprite.palette.a) || "#73eff7";
      c.fillStyle = accent;
      c.fillRect(x, y, 3, height);
      const tailX = Math.round(G.util.clamp(npc.x - cam.x, x + 8, x + width - 8));
      c.fillStyle = "rgba(244,244,244,0.97)";
      c.fillRect(tailX - 2, y + height, 5, 3);
      c.fillRect(tailX - 1, y + height + 3, 3, 2);

      c.font = `800 6.5px ${FONT_HEAD}`;
      c.fillStyle = "#566c86";
      c.fillText(speaker, x + 7, y + 4);
      c.font = `600 9px ${FONT_BODY}`;
      c.fillStyle = "#1a1c2c";
      lines.forEach((line, index) => c.fillText(line, x + 7, y + 11 + index * 9));
      c.globalAlpha = 1;
    }
  }

  function drawAbilityBar(c, p) {
    if (G.input.isTouch) return;
    const lo = G.getLoadout(G.state.formId);
    const labels = G.input.hasGamepad ? ["A", "X", "Y"] : ["A", "B", "C"];
    c.font = `800 6.5px ${FONT_HEAD}`;
    for (let i = 0; i < 3; i++) {
      const ab = G.abilities[lo[i]];
      const x = 6 + i * 34;
      const y = G.H - 20;
      c.fillStyle = "rgba(26,28,44,0.72)";
      c.fillRect(x, y, 29, 15);
      c.fillStyle = "#566c86";
      c.fillRect(x, y, 29, 1);
      c.fillRect(x, y + 14, 29, 1);
      c.fillRect(x, y, 1, 15);
      c.fillRect(x + 28, y, 1, 15);
      c.fillStyle = "#ffcd75";
      c.fillText(labels[i], x + 3, y + 5);
      if (i === 0 && G.legendEchoCandidate && G.legendEchoCandidate()) {
        c.fillText("ECHO", x + 10, y + 5);
        continue;
      }
      if (i === 0 && G.npcTalkCandidate && G.npcTalkCandidate()) {
        c.fillText("TALK", x + 10, y + 5);
        continue;
      }
      if (!ab) {
        c.fillStyle = "#94b0c2";
        c.fillText("-", x + 17, y + 5);
        continue;
      }
      const ready = (p.cooldowns[lo[i]] || 0) <= 0 && manaCost(ab) <= p.mana;
      c.fillStyle = ready ? "#f4f4f4" : "#566c86";
      c.fillText(ab.icon || "*", x + 16, y + 5);
      if (!ready) {
        const cd = Math.max(p.cooldowns[lo[i]] || 0, manaCost(ab) > p.mana ? 1 : 0);
        c.fillStyle = "rgba(26,28,44,0.75)";
        c.fillRect(x + 1, y + 1, 27, Math.min(13, Math.ceil(cd / Math.max(0.1, G.cooldownDuration ? G.cooldownDuration(ab) : ab.cooldown || 1) * 13)));
      }
    }
    const rank = G.legendRank ? G.legendRank(G.state.formId) : 0;
    if (rank >= 3) {
      const charge = G.legendCharge(G.state.formId), x = 108, y = G.H - 20;
      c.fillStyle = "rgba(26,28,44,0.8)"; c.fillRect(x, y, 53, 15);
      c.fillStyle = charge >= 100 ? "#fff3c2" : "#566c86"; c.fillRect(x + 1, y + 1, Math.round(51 * charge / 100), 13);
      c.fillStyle = charge >= 100 ? "#1a1c2c" : "#f4f4f4";
      c.fillText(G.input.hasGamepad ? "LT+RT ✦" : "R ✦", x + 4, y + 5);
    }
    const mixX = rank >= 3 ? 166 : 108;
    const mixLabel = (G.systemIntroduced?.("mix")!==false) ? (G.input.hasGamepad ? "R3 MIX" : "F MIX") : "";
    c.fillStyle = "rgba(26,28,44,0.72)";
    c.fillRect(mixX, G.H - 20, 43, 15);
    c.fillStyle = "#73eff7";
    c.fillRect(mixX, G.H - 20, 43, 1);
    c.fillStyle = "#f4f4f4";
    c.fillText(mixLabel, mixX + 4, G.H - 15);
  }

  // Optional field panels yield to the authored traveller, in screen coordinates.
  // This only affects painting; lesson, guidance and tutorial state keep running.
  function coversTraveller(cam, x, y, w, h) {
    const p = G.state.player;
    const sprite = G.forms[G.state.formId] && G.forms[G.state.formId].sprite;
    const metrics = sprite && G.spriteMetrics ? G.spriteMetrics(sprite) : { w: 24, h: 28 };
    const px = p.x - cam.x, py = p.y - cam.y;
    const halfWidth = Math.max(12, metrics.w / 2) + 2;
    const height = Math.max(28, metrics.h) + 2;
    return x < px + halfWidth && x + w > px - halfWidth &&
      y < py + 4 && y + h > py - height;
  }

  function statusOverlaps(x, y, w, h) {
    const b = statusBounds;
    return b && x < b.x + b.w + 3 && x + w + 3 > b.x &&
      y < b.y + b.h + 3 && y + h + 3 > b.y;
  }

  function feedbackOverlaps(x, y, w, h) {
    return feedbackBounds.some(box => x < box.x + box.w + 2 && x + w + 2 > box.x &&
      y < box.y + box.h + 2 && y + h + 2 > box.y);
  }

  function fieldPanelBlocked(cam, x, y, w, h) {
    if (coversTraveller(cam, x, y, w, h) || statusOverlaps(x, y, w, h)) return true;
    if (rewardCue && x < rewardCue.x + rewardCue.w && x + w > rewardCue.x &&
        y < rewardCue.y + rewardCue.h && y + h > rewardCue.y) return true;
    if (feedbackOverlaps(x, y, w, h)) return true;
    if ([bossHeaderBounds, wardHintBounds, starBounds, G.openingPromptBounds].some(box => box && x < box.x + box.w + 2 && x + w + 2 > box.x &&
        y < box.y + box.h + 2 && y + h + 2 > box.y)) return true;
    if ((G.groundRewardsHere ? G.groundRewardsHere() : []).some(reward =>
      x < reward.x - cam.x + 10 && x + w > reward.x - cam.x - 10 &&
      y < reward.y - cam.y + 4 && y + h > reward.y - cam.y - 18)) return true;
    const p = G.state.player;
    const foeBlocked = (G.state.enemies || []).some(e => {
      if (e.dead || Math.hypot(e.x - p.x, e.y - p.y) > 112) return false;
      const metrics = e.def.sprite && G.spriteMetrics ? G.spriteMetrics(e.def.sprite) : { w: e.def.size || 16, h: e.def.size || 16 };
      const scale = e.def.boss?.spriteScale || 1;
      const px = e.x + (e.hitKickX || 0) - cam.x, py = e.y + (e.hitKickY || 0) - cam.y;
      const half = metrics.w * scale / 2 + 3, height = metrics.h * scale + 10;
      return x < px + half && x + w > px - half && y < py + 4 && y + h > py - height;
    });
    if (foeBlocked) return true;
    if ((G.formEchoesHere ? G.formEchoesHere() : []).some(echo => {
      if (Math.hypot(echo.x - p.x, echo.y - p.y) > 112) return false;
      const sprite = G.forms[echo.formId]?.sprite;
      if (!sprite) return false;
      const metrics = G.spriteMetrics ? G.spriteMetrics(sprite) : { w: 24, h: 28 };
      const px = echo.x - cam.x, py = echo.y - cam.y;
      const half = Math.max(18, metrics.w / 2 + 4), height = Math.max(32, metrics.h + 9);
      return x < px + half && x + w > px - half && y < py + 6 && y + h > py - height;
    })) return true;
    return (G.state.npcs || []).some(npc => {
      if (Math.hypot(npc.x - p.x, npc.y - p.y) > 112) return false;
      const sprite = npc.def && npc.def.sprite;
      if (!sprite) return false;
      const metrics = G.spriteMetrics ? G.spriteMetrics(sprite) : { w: 14, h: 18 };
      const px = npc.x - cam.x, py = npc.y - cam.y;
      const half = Math.max(metrics.w / 2 + 3, npc.ambientOnly ? 0 : 14);
      const headroom = npc.guidancePoint ? 30 : npc.ambientOnly ? 0 : 10;
      return x < px + half && x + w > px - half && y < py + 4 && y + h > py - metrics.h - headroom - 3;
    });
  }

  let rewardLayout=null;
  function placeRewardCue(c, cam, opening = false) {
    const reward = G.nearGroundReward && G.nearGroundReward();
    if (!reward || G.ui.dialogueOpen || G.state.bossCutscene) return null;
    const key=[reward.item,reward.mapId,reward.x,reward.y,opening,G.input.isTouch,G.W,G.H].join(':');
    if(rewardLayout?.key===key){
      const box=rewardLayout.box;
      if(fieldPanelBlocked(cam,box.x,box.y,box.w,box.h)){rewardLayout.blocked=true;return null;}
      if(rewardLayout.blocked&&fieldQuiet.t<.6)return null;
      rewardLayout.blocked=false;return box;
    }
    const info = G.groundRewardInfo(reward);
    c.font = `600 8px ${FONT_BODY}`;
    const content = [info.name, info.purpose, "Walk over the treasure to collect"];
    const naturalWidth = Math.min(210, Math.ceil(Math.max(...content.map(line => c.measureText(line).width))) + 12);
    const right = G.input.isTouch ? G.W - 68 : G.W - 5;
    for (const w of [...new Set([naturalWidth, Math.min(naturalWidth, 140), Math.min(naturalWidth, 118)])]) {
      // Keep the entire explanation when a narrow clear column is available.
      const lines = content.flatMap(line => wrapText(c, line, w - 12)), h = 6 + lines.length * 10;
      const lower = G.H - h - (G.input.isTouch ? 6 : 23);
      const anchors = opening ? [39, 68, 106, lower, 5] : [68, 106, 39, lower, 5];
      for (const y of anchors) for (const x of [5, Math.max(5, right - w), Math.round((G.W - w) / 2)]) {
        if (x + w > right || y + h > G.H - (G.input.isTouch ? 4 : 23)) continue;
        if (G.input.isTouch && y + h > G.H - 68 && x < 84) continue;
        // Keep the real interaction prompt and both lower control corners clear.
        if (y + h > 125 && G.openingInteractionCandidate?.()) continue;
        if (fieldPanelBlocked(cam, x, y, w, h)) continue;
        const box={x,y,w,h,lines};rewardLayout={key,box,blocked:false};return box;
      }
    }
    return null;
  }

  function drawRewardCue(c) {
    if (!rewardCue) return;
    const { x, y, w, h, lines } = rewardCue;
    c.fillStyle = "rgba(26,28,44,.94)"; c.fillRect(x, y, w, h);
    c.fillStyle = "#f4d39c"; c.fillRect(x, y, 2, h);
    c.font = `600 8px ${FONT_BODY}`;
    for (let i = 0; i < lines.length; i++) {
      c.fillStyle = i === 0 ? "#f4d39c" : "#f4f4f4";
      c.fillText(fitText(c, lines[i], w - 12), x + 6, y + 4 + i * 10);
    }
  }

  function planFieldFeedback(c, cam) {
    const plan = [];
    if (dialogueData || menuOpen || G.state.bossCutscene ||
        G.state.enemies.some(enemy => !enemy.dead && enemy.def.miniboss && enemy.bossEngaged)) return plan;
    const right = G.W - (G.input.isTouch ? 68 : 5);
    function place(notice, heading, text) {
      if(notice.layout && notice.layout.touch===G.input.isTouch){
        const card=notice.layout;
        if(fieldPanelBlocked(cam,card.x,card.y,card.w,card.h)){notice.blocked=true;return;}
        if(notice.blocked&&fieldQuiet.t<.6)return;
        notice.blocked=false;feedbackBounds.push(card);plan.push({...card,notice});return;
      }
      for (const w of [196, 160, 128]) {
        if (w > right - 5) continue;
        c.font = `800 6.5px ${FONT_HEAD}`;
        const titles = heading ? wrapText(c, heading, w - 12) : [];
        c.font = `600 9px ${FONT_BODY}`;
        const lines = text ? wrapText(c, text, w - 12) : [];
        const h = 8 + titles.length * 10 + lines.length * 10;
        for (const y of [39, 68, 106, 5]) for (const x of [5, right - w]) {
          if (y + h > G.H - 23) continue;
          if (G.input.isTouch && y + h > G.H - 68 && x < 84) continue;
          // The native prompt has its own actor-aware lower anchor.
          if (y + h > 125 && G.openingInteractionCandidate?.()) continue;
          if (fieldPanelBlocked(cam, x, y, w, h)) continue;
          const box = { x, y, w, h };
          feedbackBounds.push(box);
          notice.layout={titles,lines,...box,touch:G.input.isTouch};
          plan.push({ notice, ...notice.layout });
          return;
        }
      }
    }
    for (const notice of toasts) {
      if (rewardCue && notice.text.startsWith(rewardCue.lines[0] + " revealed")) continue;
      place(notice, "", notice.text);
    }
    if (bannerData) place(bannerData, bannerData.title, bannerData.sub);
    return plan;
  }

  function drawFieldFeedback(c, plan) {
    for (const card of plan) {
      const { notice, titles, lines, x, y, w, h } = card;
      notice.visible = true;
      const alpha = titles.length
        ? notice.t < .2 ? notice.t / .2 : notice.t > 2.7 ? (3.2 - notice.t) / .5 : 1
        : notice.t > notice.dur - .3 ? (notice.dur - notice.t) / .3 : 1;
      c.globalAlpha = Math.max(0, alpha) * .95;
      c.fillStyle = "rgba(26,28,44,.9)"; c.fillRect(x, y, w, h);
      c.fillStyle = titles.length ? "#ffcd75" : "#d9a7ff"; c.fillRect(x, y, 2, h);
      let by = y + 4;
      c.font = `800 6.5px ${FONT_HEAD}`; c.fillStyle = "#ffcd75";
      for (const line of titles) { c.fillText(line, x + 6, by); by += 10; }
      c.font = `600 9px ${FONT_BODY}`; c.fillStyle = "#f4f4f4";
      for (const line of lines) { c.fillText(line, x + 6, by); by += 10; }
      c.globalAlpha = 1;
    }
  }

  function placeStatus(cam, width) {
    // Keep essential information opaque; use a clear anchor when the traveller
    // reaches the north wall. Reserve the map/pause buttons at the right edge.
    const boss = G.state.enemies.some(e => e.def.miniboss && e.bossEngaged && !e.dead);
    const bossX = Math.round((G.W - 150) / 2);
    const blocked = (x, y) => coversTraveller(cam, x, y, width, 30) ||
      (boss && x < bossX + 153 && x + width + 3 > bossX && y < 25 && y + 33 > 4);
    let x = 5, y = 5;
    if (blocked(x, y)) {
      x = Math.max(5, G.W - 60 - width);
      if (blocked(x, y)) {
        x = 5;
        y = 40;
        if (coversTraveller(cam, x, y, width, 30))
          y = Math.max(40, Math.ceil(G.state.player.y - cam.y + 10));
      }
    }
    return { x, y, w: width, h: 30 };
  }

  function drawMinimap(c, cam) {
    if (G.input.isTouch) return;
    const s = G.state;
    if (!s.grid || s.mapW <= 0 || s.mapH <= 0) return;
    const w = 62;
    const h = 42;
    const x0 = G.W - w - 5;
    const y0 = 21;
    if (fieldPanelBlocked(cam, x0, y0, w, h)) return;
    const step = Math.max(1, Math.ceil(Math.max(s.mapW / (w - 4), s.mapH / (h - 4))));
    const sx = (w - 4) / s.mapW;
    const sy = (h - 4) / s.mapH;

    c.fillStyle = "rgba(26,28,44,0.78)";
    c.fillRect(x0, y0, w, h);
    c.fillStyle = "#566c86";
    c.fillRect(x0, y0, w, 1);
    c.fillRect(x0, y0 + h - 1, w, 1);
    c.fillRect(x0, y0, 1, h);
    c.fillRect(x0 + w - 1, y0, 1, h);

    for (let y = 0; y < s.mapH; y += step) {
      for (let x = 0; x < s.mapW; x += step) {
        const cell = s.grid[y][x];
        if (cell.portal) c.fillStyle = cell.stars && s.stars < cell.stars ? "#6b4a2b" : "#ffcd75";
        else if (cell.tile === "tree") c.fillStyle = "#257179";
        else if (cell.tile === "water") c.fillStyle = "#3b5dc9";
        else if (cell.tile === "wall" || cell.tile === "rock") c.fillStyle = "#566c86";
        else if (cell.tile === "floor") c.fillStyle = "#4a5b74";
        else c.fillStyle = "#38b764";
        c.fillRect(x0 + 2 + Math.floor(x * sx), y0 + 2 + Math.floor(y * sy), Math.max(1, Math.ceil(step * sx)), Math.max(1, Math.ceil(step * sy)));
      }
    }

    c.fillStyle = "#b13e53";
    for (const e of s.enemies) {
      if (e.dead) continue;
      c.fillRect(x0 + 2 + Math.floor((e.x / G.TILE) * sx), y0 + 2 + Math.floor((e.y / G.TILE) * sy), 2, 2);
    }
    c.fillStyle = "#f4f4f4";
    c.fillRect(x0 + 1 + Math.floor((s.player.x / G.TILE) * sx), y0 + 1 + Math.floor((s.player.y / G.TILE) * sy), 3, 3);
  }

  function drawQuestTracker(c, cam) {
    if(G.showFieldMastery?.()===false)return;
    const field = G.fieldMasteryQuest && G.fieldMasteryQuest();
    if(fieldQuiet.t<.6 || !(G.systemIntroduced?.("forms")!==false))return;
    const automatic = G.relevantMasteryQuests ? G.relevantMasteryQuests(1) : [];
    const lessons = field ? [field, ...automatic.filter(entry => entry.quest.id !== field.quest.id)].slice(0, 3) : automatic;
    if (!lessons.length) return;
    const active = lessons[0];
    const { form, quest, progress, slot } = active;
    const boxW=128,x=G.W-boxW-5,y=G.input.isTouch?45:80;
    c.font = `600 8px ${FONT_BODY}`;
    const lessonLines=wrapText(c,quest.text,boxW-10),boxH=28+lessonLines.length*10;
    if(fieldPanelBlocked(cam,x,y,boxW,boxH))return;
    const pulse = G.state.masteryHudPulse > 0;

    c.fillStyle = "rgba(26,28,44,0.78)";
    c.fillRect(x, y, boxW, boxH);
    c.fillStyle = pulse ? "#a7f070" : "#ffcd75";
    c.fillRect(x, y, boxW, 1);
    c.font = `800 6.5px ${FONT_HEAD}`;
    c.fillText(`${form.icon} ${form.name.toUpperCase()} · MASTERY`, x + 4, y + 3);
    if (lessons.length > 1) {
      const more = `+${lessons.length - 1}`;
      c.fillStyle = "#94b0c2";
      c.fillText(more, x + boxW - c.measureText(more).width - 4, y + 3);
    }

    c.font = `600 8px ${FONT_BODY}`;
    const suffix = `${progress}/${quest.count}`;
    const suffixW = c.measureText(suffix).width;
    const slotLabel = slot > 0 ? `${["A", "B", "C"][slot]} · ` : "";
    c.fillStyle = "#f4f4f4";
    lessonLines.forEach((line,i)=>c.fillText(line,x+4,y+13+i*10));
    c.fillStyle = pulse ? "#a7f070" : "#ffcd75";
    c.fillText(suffix, x + boxW - suffixW - 4, y + boxH - 15);
    c.fillStyle = "#141724";
    c.fillRect(x + 4, y + boxH - 4, boxW - 8, 3);
    c.fillStyle = pulse ? "#a7f070" : "#ffcd75";
    c.fillRect(x + 4, y + boxH - 4, Math.round((boxW - 8) * progress / Math.max(1, quest.count)), 3);
  }

  function drawTutorial(c, cam) {
    const prompt = G.tutorial && G.tutorial.prompt();
    if (!prompt) return;
    const touch = G.input.isTouch;
    const boxW = touch ? 158 : 184;
    c.font=`600 ${touch?8:9}px ${FONT_BODY}`;
    const lines=wrapText(c,prompt.text,boxW-10),boxH=14+lines.length*11;
    const x = touch ? 5 : Math.round((G.W - boxW) / 2);
    const y = touch ? 60 : G.H - boxH - 26;
    if (fieldPanelBlocked(cam, x, y, boxW, boxH)) return;
    c.fillStyle = "rgba(26,28,44,0.9)";
    c.fillRect(x, y, boxW, boxH);
    c.fillStyle = "#73eff7";
    c.fillRect(x, y, boxW, 1);
    c.font = `800 ${touch ? 6.5 : 7}px ${FONT_HEAD}`;
    c.fillStyle = "#73eff7";
    c.fillText(prompt.title, x + 5, y + 4);
    c.font = `600 ${touch ? 8 : 9}px ${FONT_BODY}`;
    c.fillStyle = "#f4f4f4";
    lines.forEach((line,i)=>c.fillText(line,x+5,y+13+i*11));
  }

  function drawStoryTracker(c, cam) {
    if (!G.storyGoal || G.state.bossCutscene || G.ui.dialogueOpen) return;
    const goal = G.currentTask();
    if (goal.kind === "story" && G.guidanceShowStoryCard && !G.guidanceShowStoryCard()) return;
    const boxW=128,x=5,y=38;
    c.font = `600 8px ${FONT_BODY}`;
    const lines=wrapText(c,goal.short,boxW-10),boxH=13+lines.length*10;
    if(fieldPanelBlocked(cam,x,y,boxW,boxH))return;
    c.fillStyle = "rgba(26,28,44,0.82)";
    c.fillRect(x, y, boxW, boxH);
    c.fillStyle = goal.color;
    c.fillRect(x, y, 2, boxH);
    c.font = `800 6.5px ${FONT_HEAD}`;
    c.fillStyle = goal.complete ? "#a7f070" : goal.color;
    c.fillText(goal.label, x + 5, y + 3);
    c.font = `600 8px ${FONT_BODY}`;
    c.fillStyle = "#f4f4f4";
    lines.forEach((line,i)=>c.fillText(line,x+5,y+12+i*10));
  }

  function drawWardHint(c, cam) {
    if (!G.tutorial || !G.tutorial.coaching("ward")) return;
    const p = G.state.player;
    let nearest = null;
    let nearestDist = Infinity;
    for (const enemy of G.state.enemies) {
      if (enemy.dead || !enemy.ward || enemy.ward.hp <= 0) continue;
      const dist = G.util.dist(p.x, p.y, enemy.x, enemy.y);
      if (dist < 115 && dist < nearestDist) {
        nearest = enemy;
        nearestDist = dist;
      }
    }
    if (!nearest) return;
    const type = G.DAMAGE_TYPES[nearest.ward.types[0]];
    const label = `${type.icon} ${type.name.toUpperCase()}`;
    const suggestion = G.guidanceWardSuggestion ? G.guidanceWardSuggestion(nearest) : null;
    const formLabel = suggestion && suggestion.form ? `⇄ ${suggestion.form.name.toUpperCase()}` : "";
    c.font = `600 8px ${FONT_BODY}`;
    const w = Math.max(c.measureText(label).width, formLabel ? c.measureText(formLabel).width : 0) + 6;
    const x = Math.round(G.util.clamp(nearest.x - cam.x - w / 2, 2, G.W - w - 2));
    const h = formLabel ? 18 : 10;
    const y = Math.round(G.util.clamp(nearest.y - cam.y - nearest.def.size - h - 8, 2, G.H - h - 2));
    wardHintBounds = { x, y, w, h };
    c.fillStyle = "rgba(26,28,44,0.85)";
    c.fillRect(x, y, w, h);
    c.fillStyle = type.color;
    c.fillRect(x, y, 2, h);
    c.fillText(label, x + 4, y + 1);
    if (formLabel) {
      c.fillStyle = "#d9a7ff";
      c.fillText(formLabel, x + 4, y + 9);
    }
  }

  function bossBarBlocked(cam, boss, x, y, w, h) {
    if (!cam) return false;
    if (coversTraveller(cam, x, y, w, h)) return true;
    const m = boss.def.sprite && G.spriteMetrics ? G.spriteMetrics(boss.def.sprite) : { w: boss.def.size || 20, h: boss.def.size || 20 };
    const scale = boss.def.boss?.spriteScale || 1;
    const bx = boss.x + (boss.hitKickX || 0) - cam.x;
    const by = boss.y + (boss.hitKickY || 0) - cam.y;
    const bHalf = (m.w * scale) / 2 + 4;
    const bTop = by - m.h * scale - 12;
    if (x < bx + bHalf && x + w > bx - bHalf && y < by + 3 && y + h > bTop) return true;
    for (const e of G.state.enemies || []) {
      if (e.dead || (!e.custardPie && !e.foldroadPaper && !e.guardianProp)) continue;
      const ex = e.x - cam.x, ey = e.y - cam.y;
      if (x < ex + 14 && x + w > ex - 14 && y < ey + 4 && y + h > ey - 22) return true;
    }
    for (const f of G.fx || []) {
      if (f.kind !== "num") continue;
      const fx = f.x - cam.x, fy = f.y - cam.y;
      if (x < fx + 22 && x + w > fx - 22 && y < fy + 10 && y + h > fy - 2) return true;
    }
    for (const hz of G.state.bossHazards || []) {
      if (hz.cancelled || hz.owner !== boss) continue;
      if (hz.kind === "pieRain") {
        const hx = hz.x - cam.x, hy = hz.y - cam.y, r = hz.radius || 17;
        if (x < hx + r && x + w > hx - r && y < hy + r && y + h > hy - r) return true;
      }
      if (hz.kind === "foldCut") {
        const hx = hz.x - cam.x, hy = hz.y - cam.y, span = (hz.length || 120) / 2;
        if (x < hx + span && x + w > hx - span && y < hy + 16 && y + h > hy - 16) return true;
      }
    }
    return false;
  }

  function bossBarDockY(cam, boss) {
    const w = 150, h = 17, x = Math.round((G.W - w) / 2);
    if (!cam || !bossBarBlocked(cam, boss, x, 4, w, h)) return 4;
    const bottomY = G.H - h - 4;
    return bottomY;
  }

  function drawBossBar(c, cam) {
    const boss = G.state.enemies.find((enemy) => enemy.def.miniboss && enemy.bossEngaged && !enemy.dead);
    if (!boss) return false;
    const w = 150;
    const x = Math.round((G.W - w) / 2);
    const y = bossBarDockY(cam, boss);
    bossHeaderBounds = { x, y, w, h: 17 };
    G.bossHeaderBounds = bossHeaderBounds;
    const color = (boss.def.boss && boss.def.boss.color) || "#ffcd75";
    const phaseLabel = ["I", "II", "III"][boss.bossPhase - 1] || String(boss.bossPhase);
    const round = G.state.gauntletRun
      ? ` · ${Math.min(G.state.gauntletRun.index + 1, G.state.gauntletRun.bosses.length)}/${G.state.gauntletRun.bosses.length}`
      : "";
    const label = `${boss.def.name.toUpperCase()}  ${phaseLabel}${round}`;
    const frac = Math.max(0, boss.hp / boss.def.hp);

    c.fillStyle = "rgba(26,28,44,0.88)";
    c.fillRect(x, y, w, 17);
    c.fillStyle = color;
    c.fillRect(x, y, w, 1);
    c.font = `800 6.5px ${FONT_HEAD}`;
    c.fillStyle = "#f4f4f4";
    const labelW = c.measureText(label).width;
    c.fillText(label, Math.round(G.W / 2 - labelW / 2), y + 3);
    c.fillStyle = "#333c57";
    c.fillRect(x + 5, y + 11, w - 10, 3);
    c.fillStyle = boss.bossPhase >= 2 ? "#b13e53" : color;
    c.fillRect(x + 5, y + 11, Math.round((w - 10) * frac), 3);
    const staggerFrac = boss.bossStaggerT > 0
      ? 1
      : Math.max(0, (boss.bossStagger || 0) / G.BOSS_STAGGER_HITS);
    c.fillStyle = "#333c57";
    c.fillRect(x + 5, y + 15, w - 10, 1);
    if (staggerFrac > 0) {
      c.fillStyle = boss.bossStaggerT > 0 ? "#fff3c2" : "#ffcd75";
      c.fillRect(x + 5, y + 15, Math.round((w - 10) * staggerFrac), 1);
    }
    return true;
  }

  /* ---------- the on-screen HUD ---------- */
  function drawHUD(cam) {
    const c = uiCtx;
    // Work in the same 320x180 coordinates as the game world —
    // the transform blows it up to full screen resolution.
    c.setTransform(uiScale, 0, 0, uiScale, 0, 0);
    c.clearRect(0, 0, G.W, G.H);
    G.text.paintWorldLabels(c, uiScale);
    statusBounds = null;
    rewardCue = null;
    feedbackBounds = [];
    bossHeaderBounds = wardHintBounds = starBounds = null;
    G.bossHeaderBounds = null;
    G.openingPromptBounds = null;
    let fieldFeedback = [];
    c.textBaseline = "top";

    const p = G.state.player;
    const form = G.playerForm();

    const drawFloatingNums = () => {
      c.font = `800 6.5px ${FONT_HEAD}`;
      for (const f of G.fx) {
        if (f.kind !== "num") continue;
        c.globalAlpha = Math.max(0, 1 - f.t / f.dur);
        const tw = c.measureText(f.text).width;
        const sx = G.util.clamp(f.x - cam.x - tw / 2, 2, G.W - tw - 2);
        let sy = Math.max(2, f.y - cam.y);
        if (
          bossHeaderBounds &&
          sx < bossHeaderBounds.x + bossHeaderBounds.w + 2 &&
          sx + tw + 2 > bossHeaderBounds.x &&
          sy < bossHeaderBounds.y + bossHeaderBounds.h + 1 &&
          sy + 8 > bossHeaderBounds.y
        ) {
          sy = bossHeaderBounds.y < G.H / 2
            ? bossHeaderBounds.y + bossHeaderBounds.h + 2
            : Math.max(2, bossHeaderBounds.y - 10);
        }
        c.fillStyle = "#1a1c2c";
        c.fillText(f.text, sx + 0.7, sy + 0.7);
        c.fillStyle = f.color;
        c.fillText(f.text, sx, sy);
        c.globalAlpha = 1;
      }
    };

    const openingHud = G.drawOpeningHud && G.drawOpeningHud(c, cam);
    if (openingHud) {
      statusBounds = openingHud.status || null;
      bossHeaderBounds = openingHud.boss || null;
      G.bossHeaderBounds = bossHeaderBounds;
      drawFloatingNums();
    }
    if (!openingHud) {
    const maxH = G.playerMaxHearts();
    const hp = G.playerHp();
    c.font = `800 6.5px ${FONT_HEAD}`;
    const label = `${form.icon} ${form.name} Lv${G.formLevel(form.id)}`;
    const chipW = c.measureText(label).width + 6;
    const pantryBuffs = [];
    if (p.pantryGuard > 0) pantryBuffs.push({ text: "WARD", color: "#ffcd75" });
    if (p.pantryHasteT > 0) pantryBuffs.push({ text: "FAST", color: "#ef7d57" });
    if (p.pantryQuickT > 0) pantryBuffs.push({ text: "QUICK", color: "#73eff7" });
    if (p.pantryMagnetT > 0) pantryBuffs.push({ text: "MAG", color: "#d9a7ff" });
    c.font = `800 6.5px ${FONT_HEAD}`;
    const buffsW = pantryBuffs.reduce((w, buff) => w + c.measureText(buff.text).width + 7, 0);
    statusBounds = placeStatus(cam, Math.max(chipW + buffsW + 3, maxH * 9 + (p.passiveBarrier || 0) * 7 + 3, 43));
    c.save();
    c.translate(statusBounds.x - 5, statusBounds.y - 5);

    /* hearts */
    for (let i = 0; i < maxH; i++) {
      const x = 6 + i * 9, y = 6;
      c.fillStyle = i < hp ? "#b13e53" : "#333c57";
      c.fillRect(x, y + 1, 3, 3);
      c.fillRect(x + 4, y + 1, 3, 3);
      c.fillRect(x + 1, y + 3, 5, 3);
      c.fillRect(x + 2, y + 5, 3, 2);
      if (i < hp) { c.fillStyle = "#f4f4f4"; c.fillRect(x + 1, y + 2, 1, 1); }
    }
    for (let i = 0; i < (p.passiveBarrier || 0); i++) {
      const x = 7 + maxH * 9 + i * 7, y = 6;
      c.fillStyle = "#73eff7";
      c.fillRect(x + 2, y, 3, 1);
      c.fillRect(x + 1, y + 1, 5, 4);
      c.fillRect(x + 2, y + 5, 3, 2);
      c.fillStyle = "#f4f4f4";
      c.fillRect(x + 2, y + 2, 1, 1);
    }

    /* mana bar */
    c.fillStyle = "#1a1c2c";
    c.fillRect(6, 16, 42, 5);
    const manaW = Math.round(40 * (p.mana / p.manaMax));
    c.fillStyle = "#29366f";
    c.fillRect(7, 17, 40, 3);
    c.fillStyle = "#41a6f6";
    c.fillRect(7, 17, manaW, 3);
    if (p.mana < p.manaMax && p.manaRegenDelay <= 0) {
      const pulse = 0.45 + 0.45 * Math.sin(G.state.time * 8);
      c.fillStyle = `rgba(115,239,247,${pulse})`;
      c.fillRect(Math.min(46, 7 + manaW), 17, 1, 3);
    }

    /* current form chip */
    c.font = `800 6.5px ${FONT_HEAD}`;
    c.fillStyle = "rgba(26,28,44,0.65)";
    c.fillRect(5, 24, chipW, 11);
    c.fillStyle = "#f4f4f4";
    c.fillText(label, 8, 27);

    let pantryX = 8 + chipW;
    c.font = `800 6.5px ${FONT_HEAD}`;
    for (const buff of pantryBuffs) {
      const w = c.measureText(buff.text).width + 5;
      c.fillStyle = "rgba(26,28,44,0.72)";
      c.fillRect(pantryX, 24, w, 11);
      c.fillStyle = buff.color;
      c.fillRect(pantryX, 24, 2, 11);
      c.fillText(buff.text, pantryX + 3, 27);
      pantryX += w + 2;
    }

    c.restore();

    const entranceFocus = G.world && G.world.nearPortal && G.world.nearPortal(56);
    const bossBarShown = drawBossBar(c, cam);
    drawFloatingNums();
    if (!G.state.bossCutscene) drawWardHint(c, cam);
    const encounterFocus = bossBarShown || (G.state.mapId === "emberRidge" && G.ridgeSurvey && G.ridgeSurvey().active);
    /* Reserve and paint the earned-star counter before optional field cards. */
    c.font = `800 6.5px ${FONT_HEAD}`;
    const starTxt = `⭐${G.state.stars}`;
    const sw = c.measureText(starTxt).width + 6;
    c.fillStyle = "rgba(26,28,44,0.65)";
    starBounds = { x: G.W - sw - 4, y: Math.max(5, G.touchHudTop || 0), w: sw, h: 11 };
    c.fillRect(starBounds.x, starBounds.y, sw, 11);
    c.fillStyle = "#ffcd75";
    c.fillText(starTxt, starBounds.x + 3, starBounds.y + 3);

    // Reserve the stable world prompt before optional cards and notices choose
    // their docks. An actor-aware prompt can sit well above the bottom edge.
    const interactionShown = G.drawOpeningPrompt && G.drawOpeningPrompt(c, cam);
    rewardCue = placeRewardCue(c, cam);
    fieldFeedback = planFieldFeedback(c, cam);
    if (!encounterFocus && !entranceFocus) drawLocationChip(c, cam);

    if (!G.state.bossCutscene) {
      // Let travellers see the actual gate; health, stars, warnings and arts stay.
      if (!entranceFocus && !encounterFocus) {
        drawMinimap(c, cam);
        drawStoryTracker(c, cam);
        drawQuestTracker(c, cam);
      }
      if (!rewardCue && !interactionShown && !entranceFocus && !encounterFocus && G.drawGuidanceHud) G.drawGuidanceHud(c, cam);
      if (!rewardCue) drawWayfinderHint(c);
      drawTutorial(c, cam);
      drawAbilityBar(c, p);
    }
    } // standard HUD; the opening keeps its own compact field layout
    if (openingHud) rewardCue = placeRewardCue(c, cam, true);
    drawNpcChatter(c, cam);
    drawRewardCue(c);

    drawFieldFeedback(c, fieldFeedback);

    /* banner (quest done / new form!) */
    if (openingHud && bannerData) {
      const b = bannerData;
      const alpha = b.t < 0.2 ? b.t / 0.2 : b.t > 2.7 ? (3.2 - b.t) / 0.5 : 1;
      c.globalAlpha = Math.max(0, alpha);

      const boxW=G.W-(G.input.isTouch?68:0);
      c.font = `800 8px ${FONT_HEAD}`;
      const titleLines = wrapText(c, b.title, boxW - 24);
      c.font = `600 10px ${FONT_BODY}`;
      const subLines = b.sub ? wrapText(c, b.sub, boxW - 24) : [];
      const boxH = 10 + titleLines.length * 12 + subLines.length * 10;
      const boxY = Math.round((G.H - boxH) / 2 - 12);

      c.fillStyle = "rgba(26,28,44,0.88)";
      c.fillRect(0, boxY, boxW, boxH);
      c.fillStyle = "#ffcd75";
      c.fillRect(0, boxY, boxW, 1);
      c.fillRect(0, boxY + boxH - 1, boxW, 1);

      let by = boxY + 6;
      c.font = `800 8px ${FONT_HEAD}`;
      c.fillStyle = "#ffcd75";
      for (const line of titleLines) {
        c.fillText(line, Math.round(boxW / 2 - c.measureText(line).width / 2), by);
        by += 12;
      }
      c.font = `600 10px ${FONT_BODY}`;
      c.fillStyle = "#c8d8e0";
      for (const line of subLines) {
        c.fillText(line, Math.round(boxW / 2 - c.measureText(line).width / 2), by);
        by += 10;
      }
      c.globalAlpha = 1;
    }
    if (G.state.bossCutscene && !dialogueData) {
      const skip = "TAP AN ABILITY FOR NEXT";
      c.font = `800 6.5px ${FONT_HEAD}`;
      const skipW = c.measureText(skip).width;
      c.fillStyle = "rgba(26,28,44,0.8)";
      c.fillRect(Math.round(G.W / 2 - skipW / 2 - 4), G.H - 17, skipW + 8, 10);
      c.fillStyle = "#94b0c2";
      c.fillText(skip, Math.round(G.W / 2 - skipW / 2), G.H - 14);
    }
    drawDialogue(c);
    if (menuOpen && activeTab === "forms") drawFormPreviews(false);
  }

  /* ---------- keep touch buttons showing the right icons ---------- */
  function syncButtons() {
    if (!G.input.isTouch || !G.state) return;
    const lo = G.getLoadout(G.state.formId);
    const p = G.state.player;
    const ids = ["btn-a", "btn-b", "btn-c"];
    const mixReady=G.systemIntroduced?.("mix")!==false;
    const formsReady=G.systemIntroduced?.("forms")!==false;
    let sig = `introduced:${mixReady}:${formsReady}:`;
    const labels = ids.map((elId, i) => {
      const station = i === 0 && G.openingInteractionCandidate?.();
      if (station?.id === "field-kit") {
        const icon = G.HELP_LANTERNS.find(l => l.key === station.kind)?.icon || "♢";
        sig += "station:" + station.kind;
        return icon;
      }
      if (i === 0 && G.legendEchoCandidate && G.legendEchoCandidate()) {
        sig += "echo";
        return "ECHO";
      }
      if (i === 0 && G.npcTalkCandidate && G.npcTalkCandidate()) {
        sig += "talk";
        return "TALK";
      }
      const ab = G.abilities[lo[i]];
      if (!ab) return "·";
      const ready = (p.cooldowns[lo[i]] || 0) <= 0 && manaCost(ab) <= p.mana;
      sig += lo[i] + ready;
      return ab.icon;
    });
    sig += `legend${G.legendRank ? G.legendRank(G.state.formId) : 0}:${Math.floor(G.legendCharge ? G.legendCharge(G.state.formId) : 0)}`;
    if (sig === btnCache) return;
    btnCache = sig;
    document.getElementById("touch-ui").dataset.mixReady=String(mixReady);
    document.getElementById("btn-swap").style.visibility=formsReady?"visible":"hidden";
    labels.forEach((txt, i) => {
      const el = document.getElementById(ids[i]);
      el.textContent = txt;
      const ab = G.abilities[lo[i]];
      el.style.opacity = ab && (manaCost(ab) > p.mana) ? 0.4 : 1;
    });
    const ultimate = document.getElementById("btn-ultimate");
    if (ultimate) {
      const rank = G.legendRank ? G.legendRank(G.state.formId) : 0;
      const charge = G.legendCharge ? G.legendCharge(G.state.formId) : 0;
      ultimate.style.display = rank >= 3 ? "block" : "none";
      ultimate.style.setProperty("--legend-charge", `${charge}%`);
      ultimate.textContent = charge >= 100 ? "✦" : `${Math.floor(charge)}`;
      ultimate.style.opacity = charge >= 100 ? 1 : 0.62;
    }
  }

  /* ---------- pause menu ---------- */
  const menuEl = document.getElementById("menu");
  const formWheelEl = document.getElementById("form-wheel");
  const artMixerEl = document.getElementById("art-mixer");

  function dmgChip(type) {
    const t = G.DAMAGE_TYPES[type];
    return `<span class="dmg-chip" style="background:${t.color}">${t.name}</span>`;
  }

  function abilityLabel(id, form) {
    const ab = G.abilities[id];
    if (!ab) return id;
    const style = G.passives ? G.passives.styleLabel(ab.style) : ab.style;
    const synergy = form && G.passives && G.passives.formMatches(form, ab) ? "★ " : "";
    return `${ab.description ? ab.description + " · " : ""}${keepsakeArtNote(ab) ? keepsakeArtNote(ab) + " · " : ""}${synergy}${ab.icon} ${ab.name} · ${style} · ${G.DAMAGE_TYPES[ab.type].name}${ab.mana ? " · " + manaCost(ab) + " mana" : ""}`;
  }

  function escapeHtml(text) {
    return String(text).replace(/[&<>"']/g, (ch) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      "\"": "&quot;",
      "'": "&#39;",
    }[ch]));
  }

  let activeTab = "field";
  let atlasView = "world";
  let atlasSelectedId = null;
  let formLabView = "roster";
  let formRosterView = "roster";
  let masteryFormId = null;
  let settingsOpen = false;
  let labFormId = null;
  let labSlot = 1;
  let labAbilityId = null;
  let labNativeArt = false;
  let labDamageFilter = "all";
  let labStyleFilter = "all";
  let labBoostedOnly = false;
  let labSkinId = "classic";
  let labKeepsakeId = null;
  let atlasNotesOpen = false;
  let settingsDangerOpen = false;
  let expeditionLengthChoice = "3";
  let gauntletCountChoice = null;
  let gauntletRecoveryChoice = true;
  let lastFormPreviewDraw = 0;
  let formWheelOpen = false;
  let formWheelPage = 0;
  let formWheelAimIndex = -1;
  let formWheelCenter = { x: 0, y: 0 };
  let artMixerOpen = false;
  let artMixerSlot = 1;
  let artMixerPage = 0;
  const ART_MIXER_PAGE_SIZE = 8;

  function wheelPages() {
    const forms = G.unlockedForms ? G.unlockedForms() : [];
    const pages = [];
    for (let i = 0; i < forms.length; i += 8) pages.push(forms.slice(i, i + 8));
    return pages;
  }

  function renderFormWheel() {
    const pages = wheelPages();
    if (!pages.length) return;
    formWheelPage = Math.max(0, Math.min(pages.length - 1, formWheelPage));
    const forms = pages[formWheelPage];
    const choices = forms.map((id, index) => {
      const angle = -Math.PI / 2 + index * Math.PI * 2 / 8;
      const x = 50 + Math.cos(angle) * 34;
      const y = 50 + Math.sin(angle) * 34;
      const form = G.forms[id];
      return `<button class="form-wheel-choice ${id === G.state.formId ? "current" : ""} ${index === formWheelAimIndex ? "aimed" : ""}"
        style="--x:${x}%;--y:${y}%" data-wheel-form="${id}" data-wheel-index="${index}" aria-label="Become ${escapeHtml(form.name)}">
        <canvas class="icon" width="52" height="44" data-wheel-form-preview="${id}" aria-hidden="true"></canvas><span class="name">${escapeHtml(form.name)}</span></button>`;
    }).join("");
    formWheelEl.style.setProperty("--wheel-x", `${formWheelCenter.x}px`);
    formWheelEl.style.setProperty("--wheel-y", `${formWheelCenter.y}px`);
    formWheelEl.innerHTML = `<div class="form-wheel-ring" role="dialog" aria-modal="true" aria-label="Choose a form">
      ${choices}<div class="form-wheel-title"><strong>CHOOSE FORM</strong><span>Aim and release</span></div></div>
      ${pages.length > 1 ? `<div class="form-wheel-pages"><button data-wheel-page="-1" aria-label="Previous forms">◀</button>
        <span>${formWheelPage + 1} / ${pages.length}</span><button data-wheel-page="1" aria-label="Next forms">▶</button></div>` : ""}
      <button class="form-wheel-cancel" data-wheel-cancel aria-label="Close form selector">×</button>`;
    drawWheelFormPreviews();
    formWheelEl.querySelectorAll("[data-wheel-form]").forEach((button) => {
      button.addEventListener("click", () => chooseWheelForm(button.dataset.wheelForm));
      button.addEventListener("pointerenter", () => {
        formWheelAimIndex = Number(button.dataset.wheelIndex);
        syncWheelAim();
      });
    });
    formWheelEl.querySelectorAll("[data-wheel-page]").forEach((button) => button.addEventListener("click", () => {
      formWheelPage = (formWheelPage + Number(button.dataset.wheelPage) + pages.length) % pages.length;
      formWheelAimIndex = -1;
      renderFormWheel();
      if (G.sfx) G.sfx.play("menu");
    }));
    const cancel = formWheelEl.querySelector("[data-wheel-cancel]");
    if (cancel) cancel.addEventListener("click", closeFormWheel);
    const ring = formWheelEl.querySelector(".form-wheel-ring");
    if (ring) {
      ring.addEventListener("pointermove", (event) => aimFormWheel(event.clientX, event.clientY));
      ring.addEventListener("pointerup", () => commitFormWheel());
    }
  }

  function drawWheelFormPreviews() {
    if (!G.drawSprite || !G.spriteMetrics) return;
    formWheelEl.querySelectorAll("[data-wheel-form-preview]").forEach((canvas) => {
      const form = G.forms[canvas.dataset.wheelFormPreview];
      if (!form || !canvas.getContext) return;
      const c = canvas.getContext("2d");
      c.clearRect(0, 0, canvas.width, canvas.height);
      c.imageSmoothingEnabled = false;
      const sprite = G.playerAppearanceSprite ? G.playerAppearanceSprite(form) : form.sprite;
      const metrics = G.spriteMetrics(sprite);
      const scale = Math.max(1, Math.min(2, Math.floor(Math.min((canvas.width - 4) / metrics.w, (canvas.height - 2) / metrics.h))));
      G.drawSprite(c, sprite, 0, canvas.width / 2, canvas.height - 1, false, scale);
    });
  }

  function openFormWheel(origin) {
    if (formWheelOpen || artMixerOpen || G.fieldKit?.isOpen() || menuOpen || dialogueData || !G.unlockedForms || G.unlockedForms().length < 2) return false;
    const vw = window.innerWidth || document.documentElement.clientWidth || 800;
    const vh = window.innerHeight || document.documentElement.clientHeight || 450;
    const size = Math.min(310, Math.max(224, Math.min(vw, vh) * 0.78));
    const radius = size / 2;
    formWheelCenter.x = G.util.clamp(origin && origin.x || vw / 2, radius + 10, vw - radius - 10);
    formWheelCenter.y = G.util.clamp(origin && origin.y || vh / 2, radius + 10, vh - radius - 55);
    const unlocked = G.unlockedForms();
    formWheelPage = Math.max(0, Math.floor(unlocked.indexOf(G.state.formId) / 8));
    formWheelAimIndex = -1;
    formWheelOpen = true;
    formWheelEl.classList.remove("hidden");
    formWheelEl.setAttribute("aria-hidden", "false");
    renderFormWheel();
    if (G.sfx) G.sfx.play("menu");
    return true;
  }

  function closeFormWheel() {
    if (!formWheelOpen) return;
    formWheelOpen = false;
    formWheelAimIndex = -1;
    formWheelEl.classList.add("hidden");
    formWheelEl.setAttribute("aria-hidden", "true");
    formWheelEl.innerHTML = "";
    if (G.input) G.input.clearTaps();
  }

  function syncWheelAim() {
    if (!formWheelOpen) return;
    formWheelEl.querySelectorAll("[data-wheel-index]").forEach((button) =>
      button.classList.toggle("aimed", Number(button.dataset.wheelIndex) === formWheelAimIndex));
  }

  function aimFormWheel(clientX, clientY) {
    if (!formWheelOpen) return false;
    const dx = clientX - formWheelCenter.x, dy = clientY - formWheelCenter.y;
    const distance = Math.sqrt(dx * dx + dy * dy);
    if (distance < 42 || distance > 190) formWheelAimIndex = -1;
    else {
      const angle = Math.atan2(dy, dx) + Math.PI / 2;
      formWheelAimIndex = (Math.round(angle / (Math.PI * 2 / 8)) % 8 + 8) % 8;
      const page = wheelPages()[formWheelPage] || [];
      if (!page[formWheelAimIndex]) formWheelAimIndex = -1;
    }
    syncWheelAim();
    return formWheelAimIndex >= 0;
  }

  function aimFormWheelVector(vector) {
    if (!formWheelOpen || !vector) return false;
    const magnitude = Math.sqrt(vector.x * vector.x + vector.y * vector.y);
    if (magnitude < 0.45) return false;
    return aimFormWheel(formWheelCenter.x + vector.x * 100, formWheelCenter.y + vector.y * 100);
  }

  function chooseWheelForm(id) {
    if (!formWheelOpen || !G.formUnlocked(id)) return false;
    if (id !== G.state.formId) G.setForm(id);
    G.saveGame();
    closeFormWheel();
    return true;
  }

  function commitFormWheel() {
    if (!formWheelOpen || formWheelAimIndex < 0) return false;
    const page = wheelPages()[formWheelPage] || [];
    return page[formWheelAimIndex] ? chooseWheelForm(page[formWheelAimIndex]) : false;
  }

  function updateFormWheel() {
    if (!formWheelOpen) return;
    aimFormWheelVector(G.input.vec);
    if (G.input.tapped("wheelPrev")) {
      formWheelPage = (formWheelPage - 1 + wheelPages().length) % wheelPages().length;
      formWheelAimIndex = -1; renderFormWheel();
    }
    if (G.input.tapped("wheelNext")) {
      formWheelPage = (formWheelPage + 1) % wheelPages().length;
      formWheelAimIndex = -1; renderFormWheel();
    }
    if (G.input.tapped("confirm")) commitFormWheel();
    if (G.input.tapped("back") || G.input.tapped("pause")) closeFormWheel();
  }

  /* ---------- paused field mixer ---------- */
  function rankedMixerArts() {
    const form = G.playerForm();
    const loadout = G.getLoadout(G.state.formId);
    const current = loadout[artMixerSlot];
    const questArts = new Set((G.relevantMasteryQuests ? G.relevantMasteryQuests(8) : [])
      .map((entry) => entry.quest.match && entry.quest.match.ability).filter(Boolean));
    return G.availableAbilities().slice().sort((leftId, rightId) => {
      const left = G.abilities[leftId], right = G.abilities[rightId];
      const score = (ability, id) => (id === current ? 1000 : 0) +
        (ability.nativeForm === form.id ? 320 : 0) +
        (G.passives && G.passives.formMatches(form, ability) ? 220 : 0) +
        (questArts.has(id) ? 110 : 0);
      return score(right, rightId) - score(left, leftId) || left.name.localeCompare(right.name);
    });
  }

  function renderArtMixer() {
    if (!artMixerOpen) return;
    const form = G.playerForm();
    const loadout = G.getLoadout(form.id);
    const arts = rankedMixerArts();
    const pages = Math.max(1, Math.ceil(arts.length / ART_MIXER_PAGE_SIZE));
    artMixerPage = (artMixerPage % pages + pages) % pages;
    const shown = arts.slice(artMixerPage * ART_MIXER_PAGE_SIZE, (artMixerPage + 1) * ART_MIXER_PAGE_SIZE);
    const currentId = loadout[artMixerSlot];
    const slotButtons = [1, 2].filter((slot) => slot <= form.slots).map((slot) => {
      const ability = G.abilities[loadout[slot]];
      return `<button data-mix-slot="${slot}" class="${slot === artMixerSlot ? "active" : ""}">
        <span>${["A", "B", "C"][slot]}</span><strong>${ability ? `${ability.icon} ${escapeHtml(ability.name)}` : "Empty"}</strong></button>`;
    }).join("");
    artMixerEl.innerHTML = `<section class="art-mixer-panel" role="dialog" aria-modal="true" aria-label="Quick Mix">
      <header><div><span class="eyebrow">FIELD MIXER · GAME PAUSED</span><h1>⚗ ${escapeHtml(form.name)} Arts</h1>
        <p><strong>◆ ${escapeHtml(form.passive.name)}</strong> · ${escapeHtml(form.passive.description)}</p></div>
        <button data-mix-close aria-label="Close Quick Mix">×</button></header>
      <div class="art-mixer-slots" aria-label="Choose ability slot">${slotButtons}${G.pocketTreasures?.().length ? `<button data-mix-pockets data-nav-id="field-pockets"><span>♢</span><strong>Pockets</strong></button>` : ""}</div>
      <div class="art-mixer-heading"><div><span class="eyebrow">CHOOSE ${["A", "B", "C"][artMixerSlot]}</span><h2>Equip an art and return instantly</h2></div>
        <span>${arts.length} known · ${artMixerPage + 1}/${pages}</span></div>
      <div class="art-mixer-grid">${shown.map((id) => {
        const ability = G.abilities[id];
        const origin = G.forms[ability.nativeForm];
        const synergy = G.passives && G.passives.formMatches(form, ability);
        const quest = G.relevantMasteryQuests && G.relevantMasteryQuests(8)
          .some((entry) => entry.quest.match && entry.quest.match.ability === id);
        return `<button data-quick-art="${id}" class="art-mixer-card ${id === currentId ? "equipped" : ""} ${synergy ? "boosted" : ""}">
          <span class="art-mixer-icon">${ability.icon}</span><span class="art-mixer-copy"><strong>${escapeHtml(ability.name)}</strong>
          <small>${escapeHtml(G.DAMAGE_TYPES[ability.type].name)} · ${escapeHtml(G.passives ? G.passives.styleLabel(ability.style) : ability.style)}${ability.mana ? ` · ${manaCost(ability)} mana` : ""} · ${recoverySeconds(ability)}s</small>
          ${keepsakeArtNote(ability)?`<small>${escapeHtml(keepsakeArtNote(ability))}</small>`:""}${ability.description?`<small>${escapeHtml(ability.description)}</small>`:""}
          <em>${origin ? `${origin.icon} ${escapeHtml(origin.name)}` : "Found art"}${synergy ? ` · ★ ${escapeHtml(form.passive.name)}` : ""}${quest ? " · ◇ Lesson" : ""}</em></span>
          ${id === currentId ? `<b>IN ${["A", "B", "C"][artMixerSlot]}</b>` : ""}</button>`;
      }).join("")}</div>
      <footer><button data-mix-page="-1" ${pages <= 1 ? "disabled" : ""}>◀ Previous</button>
        <div class="art-mixer-controls"><span class="controller-only">X/Y SLOT · LB/RB PAGE · A EQUIP · B BACK</span><span class="touch-only">TAP AN ART · HOLD B OR C ANYTIME TO RETURN</span></div>
        <button data-mix-page="1" ${pages <= 1 ? "disabled" : ""}>Next ▶</button></footer>
    </section>`;
    artMixerEl.querySelectorAll("[data-mix-slot]").forEach((button) => button.addEventListener("click", () => changeArtMixerSlot(Number(button.dataset.mixSlot))));
    artMixerEl.querySelectorAll("[data-quick-art]").forEach((button) => button.addEventListener("click", () => equipArtFromMixer(button.dataset.quickArt)));
    artMixerEl.querySelectorAll("[data-mix-page]").forEach((button) => button.addEventListener("click", () => changeArtMixerPage(Number(button.dataset.mixPage))));
    artMixerEl.querySelector("[data-mix-close]").addEventListener("click", closeArtMixer);
    artMixerEl.querySelector("[data-mix-pockets]")?.addEventListener("click", () => { closeArtMixer(); G.fieldKit.openPockets(); });
    if (G.input.hasGamepad) {
      const preferred = artMixerEl.querySelector(`[data-quick-art="${currentId}"]`) || artMixerEl.querySelector("[data-quick-art]");
      G.menuController.focusDefault(artMixerEl, preferred);
    }
  }

  function openArtMixer(slot) {
    const form = G.state && G.playerForm && G.playerForm();
    if (!form || !(G.systemIntroduced?.("mix")!==false) || menuOpen || formWheelOpen || dialogueData || artMixerOpen || G.fieldKit?.isOpen() || form.slots < 1) return false;
    artMixerSlot = G.util.clamp(Number(slot) || 1, 1, form.slots);
    artMixerPage = 0;
    artMixerOpen = true;
    artMixerEl.classList.remove("hidden");
    artMixerEl.setAttribute("aria-hidden", "false");
    renderArtMixer();
    if (G.sfx) G.sfx.play("menu");
    return true;
  }

  function closeArtMixer() {
    if (!artMixerOpen) return;
    artMixerOpen = false;
    artMixerEl.classList.add("hidden");
    artMixerEl.setAttribute("aria-hidden", "true");
    artMixerEl.innerHTML = "";
    G.menuController.reset(artMixerEl);
    G.input.clearTaps();
  }

  function changeArtMixerSlot(slot) {
    const form = G.playerForm();
    if (slot < 1 || slot > form.slots) return;
    artMixerSlot = slot;
    artMixerPage = 0;
    renderArtMixer();
    if (G.sfx) G.sfx.play("menu");
  }

  function changeArtMixerPage(direction) {
    const pages = Math.max(1, Math.ceil(rankedMixerArts().length / ART_MIXER_PAGE_SIZE));
    artMixerPage = (artMixerPage + direction + pages) % pages;
    renderArtMixer();
    if (G.sfx) G.sfx.play("menu");
  }

  function equipArtFromMixer(abilityId) {
    if (!artMixerOpen || !G.availableAbilities().includes(abilityId)) return false;
    const loadout = G.getLoadout(G.state.formId);
    loadout[artMixerSlot] = abilityId;
    btnCache = "";
    G.saveGame();
    const ability = G.abilities[abilityId];
    const slot = ["A", "B", "C"][artMixerSlot];
    closeArtMixer();
    toast(`${ability.icon} ${ability.name} ready on ${slot}`, 1.8);
    G.sfx.play("pickup");
    return true;
  }

  function updateArtMixer(dt) {
    if (!artMixerOpen) return;
    if (G.input.tapped("mixSlotB")) { changeArtMixerSlot(1); return; }
    if (G.input.tapped("mixSlotC")) { changeArtMixerSlot(2); return; }
    G.menuController.update(artMixerEl, {
      preferred: artMixerEl.querySelector(".art-mixer-card.equipped") || artMixerEl.querySelector("[data-quick-art]"),
      onBack: closeArtMixer,
      onPageLeft: () => changeArtMixerPage(-1),
      onPageRight: () => changeArtMixerPage(1),
    }, dt);
    if (G.input.tapped("pause")) closeArtMixer();
  }

  function focusControllerDefault() {
    const active = settingsOpen ? menuEl.querySelector(".settings-panel button")
      : menuEl.querySelector("[data-menu-section].active");
    G.menuController.focusDefault(menuEl, active);
  }

  function menuSections() {
    const sections = [
      { id: "journey", icon: "◆", label: "Journey", routes: [["field", "Next step"], ["story", "Story so far"]] },
      { id: "forms", icon: "⚗", label: "Build", routes: [["forms", "Forms & arts"], ["quests", "Mastery"]] },
      { id: "world", icon: "🧭", label: "Travel", routes: [["map", "Atlas"]] },
    ];
    if (!(G.systemIntroduced?.("forms")!==false)) sections.splice(1,1);
    const challenges = [];
    if (G.townUnlocked && G.townUnlocked()) challenges.push(["town", "Sunrise"]);
    if (G.expeditionUnlocked && G.expeditionUnlocked()) challenges.push(["expedition", "Manyfold"]);
    if (G.heroBoardUnlocked && G.heroBoardUnlocked()) challenges.push(["board", "Good deeds"]);
    if (G.gauntletUnlocked && G.gauntletUnlocked()) challenges.push(["gauntlet", "Gauntlet"]);
    if (challenges.length) sections.push({ id: "challenges", icon: "☀", label: "Home", routes: challenges });
    if (G.state.expeditionRun) return [
      { id: "challenges", icon: "♢", label: "Crossing", routes: [["expedition", "Manyfold"]] }, sections[1]];
    return sections;
  }

  function activeMenuSection(sections) {
    return sections.find((section) => section.routes.some(([route]) => route === activeTab)) || sections[0];
  }

  function changeMenuRoute(route) {
    activeTab = route;
    if (route === "quests" && G.state) masteryFormId = G.state.formId;
    settingsOpen = false;
    buildMenu();
    menuEl.scrollTop = 0;
  }

  function cycleControllerTab(direction) {
    if (settingsOpen) return;
    const sections = menuSections();
    if (!sections.length) return;
    let index = sections.indexOf(activeMenuSection(sections));
    index = (index + direction + sections.length) % sections.length;
    changeMenuRoute(sections[index].routes[0][0]);
  }

  function controllerBack() {
    if (settingsOpen) { settingsOpen = false; buildMenu(); return; }
    if (activeTab === "forms" && formLabView === "roster" && formRosterView === "path") {
      formRosterView = "roster"; buildMenu(); menuEl.scrollTop = 0; return;
    }
    if (activeTab === "forms" && formLabView !== "roster") {
      formLabView = "roster"; formRosterView = "roster"; buildMenu(); menuEl.scrollTop = 0; return;
    }
    if (activeTab === "map" && atlasView === "local") {
      atlasView = "world"; buildMenu(); menuEl.scrollTop = 0; return;
    }
    const section = activeMenuSection(menuSections());
    if (section && section.routes[0] && activeTab !== section.routes[0][0]) {
      changeMenuRoute(section.routes[0][0]); return;
    }
    closeMenu();
  }

  function updateControllerMenu(dt) {
    if (!menuOpen) return;
    G.menuController.update(menuEl, {
      preferred: settingsOpen ? menuEl.querySelector(".settings-panel button") : menuEl.querySelector("[data-menu-section].active"),
      scrollRoot: menuEl.querySelector(".menu-body"),
      onBack: controllerBack,
      onPageLeft: () => cycleControllerTab(-1),
      onPageRight: () => cycleControllerTab(1),
    }, dt);
  }

  function openMenu(preserveRoute) {
    if (!preserveRoute) activeTab = G.state && G.state.expeditionRun ? "expedition" : "field";
    menuOpen = true;
    buildMenu();
    menuEl.classList.remove("hidden");
    menuEl.scrollTop = 0;
    if (G.input.hasGamepad) focusControllerDefault();
    G.events.emit("menuOpen", {});
  }
  function openMap() {
    activeTab = G.state && G.state.expeditionRun ? "expedition" : "map";
    atlasSelectedId = G.state && G.state.mapId;
    openMenu(true);
  }
  function openExpedition(length) {
    if([3,5,7,9].includes(length))expeditionLengthChoice=String(length);
    activeTab = "expedition";
    openMenu(true);
  }
  function closeMenu() {
    menuOpen = false;
    menuEl.classList.add("hidden");
    G.menuController.reset(menuEl);
    G.input.clearTaps();
  }
  function toggleMenu() { menuOpen ? closeMenu() : openMenu(); }

  function runningFullscreen() {
    const standalone = window.matchMedia && window.matchMedia("(display-mode: fullscreen)").matches;
    return !!(document.fullscreenElement || navigator.standalone || standalone);
  }

  async function enterFullscreen() {
    // Close immediately so the button never leaves a large menu covering the
    // game while Android enters fullscreen or iOS shows its fallback tip.
    closeMenu();
    if (runningFullscreen()) {
      toast("Fullscreen is already on", 2);
      return;
    }

    const root = document.documentElement;
    const request = root.requestFullscreen || root.webkitRequestFullscreen;
    if (!request) {
      toast("iPad: Share → Add to Home Screen for full screen", 4);
      return;
    }

    try {
      await request.call(root);
      if (screen.orientation && screen.orientation.lock) {
        screen.orientation.lock("landscape").catch(() => {});
      }
    } catch (error) {
      toast("Use Share → Add to Home Screen for full screen", 4);
    }
  }

  function buildBossPreparation() {
    const prep=G.bossPreparation?.();if(!prep)return "";
    const types=prep.types.map(id=>G.DAMAGE_TYPES[id].name).join(" or ");
    const art=G.abilities[prep.arts[0]],loadout=G.getLoadout(G.state.formId),form=G.playerForm();
    const source=G.forms[prep.source];
    const kept=G.findCurrentMixRecipe(form.id),room=G.mixRecipes(form.id).some(card=>!card);
    const actions=!prep.ready&&art?Array.from({length:form.slots},(_,i)=>{
      const slot=i+1,old=G.abilities[loadout[slot]];
      return `<button data-prep-art="${art.id}" data-prep-slot="${slot}">Put ${escapeHtml(art.name)} in ${["A","B","C"][slot]}${old?` · replaces ${escapeHtml(old.name)}`:""}</button>`;
    }).join(""):"";
    return `<article class="journey-road"><span class="eyebrow">BEFORE YOU SET OUT</span><h3>${escapeHtml(prep.enemy)} · ${escapeHtml(types)} ward</h3>
      <p>${prep.ready?`${prep.equipped?escapeHtml(G.abilities[prep.equipped].name):escapeHtml(form.name)} can break this ward. Break it to interrupt the boss and create an opening.`:art?`You’ve learned ${escapeHtml(art.name)}. Borrow it in your current form before you go.`:source?`Learn ${escapeHtml(source.name)}’s ${escapeHtml(G.abilities[source.basic].name)}. ${escapeHtml(G.unlockHint(source.id))}`:`Learn an art with ${escapeHtml(types)} damage in Build.`}</p>
      ${actions?`<p>${kept>=0?`Your current build is kept on Recipe ${kept+1}.`:room?"An unused recipe card keeps your previous build before borrowing.":"Your recipe cards are full. Save this build yourself before replacing an art."}</p>`:""}
      ${actions}${!prep.ready&&!art?`<button data-menu-route="forms">Explore forms</button>`:""}</article>`;
  }

  function buildLessonBook() {
    const lessons = G.masteryLessons(3);
    if (!lessons.length) return "";
    const form = G.forms[G.state.formId];
    return `<section class="lesson-book"><span class="eyebrow">THE BORROWED LESSON BOOK</span><h3>A little more somebody</h3>
      ${G.state.lessonQuestId ? '<button data-lesson-auto>Let the field choose my lesson</button>' : ""}
      <p>Wearing ${escapeHtml(form.name)}. Borrow an art or become the form a lesson needs. Only the form you wear earns mastery and a star. Borrowed moves still help you fight. An unused recipe card keeps your previous mix.</p>
      <div class="lesson-leaves">${lessons.map(entry => `<article><small>${escapeHtml(entry.form.name)} · ${entry.progress}/${entry.quest.count}</small>
        <h4>${escapeHtml(entry.quest.text)}</h4><p>${escapeHtml(entry.reward)}</p>
        ${entry.synergy ? `<p class="lesson-synergy">◆ ${escapeHtml(entry.synergy)}</p>` : ""}
        <div class="lesson-actions">${entry.requiredForm && entry.requiredForm !== form.id ?
          `<button data-lesson="${entry.quest.id}" data-lesson-slot="1">Become ${escapeHtml(G.forms[entry.requiredForm].name)} &amp; follow</button>` :
          entry.ability && entry.slot < 0 ? [1, 2].filter(slot => slot <= form.slots).map(slot =>
          `<button data-lesson="${entry.quest.id}" data-lesson-slot="${slot}">Borrow ${escapeHtml(G.abilities[entry.ability].name)} in ${["A", "B", "C"][slot]}</button>`).join("") :
          `<button data-lesson="${entry.quest.id}" data-lesson-slot="1">${G.state.lessonQuestId === entry.quest.id ? "Following this lesson" : "Follow this lesson"}</button>`}</div></article>`).join("")}</div></section>`;
  }

  function buildMixRecipeCards(formId) {
    const recipes = G.mixRecipes(formId);
    return `<section class="mix-recipes"><span class="eyebrow">FOLDED RECIPE CARDS · ${escapeHtml(G.forms[formId].name)}</span>
      <p>Save this form's arts, carried Mark, keepsake, and followed lesson together. A complete card becomes this form when recalled. Saving again replaces that card.</p><div class="recipe-cards">${[0, 1, 2].map(index => {
        const recipe = recipes[index], details = recipe && G.mixRecipeDetails(formId, index), ready = details?.ready;
        const markText = details?.complete ? details.mark ? `${details.mark.icon} ${details.mark.name}` : recipe.mark ? "Unavailable World Mark" : "No World Mark carried" : "Arts only · keeps your carried Mark";
        const lesson = details?.lesson;
        const keepsakeText = details?.keepsakeSaved ? details.keepsake ? details.keepsake.name : recipe.keepsake ? "Unavailable keepsake" : "No keepsake carried" : "Earlier card · keeps your carried keepsake";
        const lessonText = lesson && !G.questsDone.includes(lesson.quest.id) ? `${lesson.form.name} · ${lesson.quest.text}` : "Let the field choose a lesson";
        return `<article><h4>Recipe ${index + 1}</h4><p>${details ? details.arts.slice(1).map((art, i) => `${["B", "C"][i]} · ${escapeHtml(G.abilities[art]?.name || (art ? "Unavailable art" : "Native art"))}`).join("<br>") : "An empty page for a good idea."}</p>
          ${details ? `<p class="recipe-mark">${escapeHtml(markText)}</p><small>${escapeHtml(keepsakeText)}${details.complete ? `<br>${escapeHtml(lessonText)}` : ""}</small>` : ""}
          ${recipe && !ready ? `<small>${escapeHtml(details.reason)}</small>` : ""}<div class="lesson-actions">
          <button data-recipe-save="${index}" data-recipe-form="${formId}">${recipe ? "Replace" : "Save current"}</button>
          <button data-recipe-recall="${index}" data-recipe-form="${formId}" ${ready ? "" : "disabled"}>${details?.complete && formId !== G.state.formId ? "Become & recall" : "Recall"}</button></div></article>`;
      }).join("")}</div></section>`;
  }

  function buildFieldTab() {
    const form = G.playerForm();
    const loadout = G.getLoadout(form.id);
    const goal = G.currentTask();
    const campaign = goal.kind === "story" ? goal : G.storyGoal();
    const lesson = G.fieldMasteryQuest && G.fieldMasteryQuest();
    const mapName = G.state.mapDef && G.state.mapDef.name || G.state.mapId || "Unknown road";
    const artButtons = [1, 2].filter((slot) => slot <= form.slots).map((slot) => {
      const ability = G.abilities[loadout[slot]];
      const synergy = ability && G.passives && G.passives.formMatches(form, ability);
      return `<button data-quick-mix="${slot}" class="field-art ${synergy ? "boosted" : ""}"><span>${["A", "B", "C"][slot]}</span>
        <div><strong>${ability ? `${ability.icon} ${escapeHtml(ability.name)}` : "Choose an art"}</strong>
        <small>${ability ? `${escapeHtml(G.DAMAGE_TYPES[ability.type].name)} · ${escapeHtml(G.passives.styleLabel(ability.style))}${synergy ? ` · ★ ${escapeHtml(form.passive.name)}` : ""}` : "Open Quick Mix"}</small></div><b>CHANGE</b></button>`;
    }).join("");
    const lessonHtml = lesson ? `<div class="field-lesson"><span>${lesson.form.icon}</span><div><strong>${escapeHtml(lesson.quest.text)}</strong>
      <small>${escapeHtml(lesson.form.name)} mastery · ${lesson.progress}/${lesson.quest.count}${lesson.slot > 0 ? ` · Slot ${["A", "B", "C"][lesson.slot]}` : ""}</small>
      <i><b style="width:${Math.round(100 * lesson.progress / Math.max(1, lesson.quest.count))}%"></b></i></div></div>`
      : `<div class="field-lesson complete"><span>✦</span><div><strong>No lesson for this mix</strong><small>Change form or visit Build / Mastery to choose another lesson.</small></div></div>`;
    const progress=goal.progress||{value:0,total:1,label:"YOUR JOURNEY"};
    const reward=G.fieldMasteryReward ? G.fieldMasteryReward() : null;
    const routes=G.localJourneyRoutes ? G.localJourneyRoutes() : [];
    const carriedMark = G.activeWorldMarkDiscipline && G.activeWorldMarkDiscipline();
    const carriedKeepsake = G.activeKeepsake && G.activeKeepsake();
    const glasswaterProgress=G.glasswaterSurvey?.();
    const glasswater=G.state.mapId==="glasswaterDesert"?glasswaterProgress:null;
    const prairie=G.state.mapId==="sunstepPrairie"?G.prairieSurvey?.():null;
    const mistwood=G.state.mapId==="mistwood"?G.mistwoodSurvey?.():null;
    const shattercoast=G.state.mapId==="shattercoast"?G.shattercoastChronicle?.():null;
    const grove=G.state.mapId==="whispering-grove"?G.groveSurvey?.():null;
    const starfall=G.state.mapId==="starfallRuins"?G.starfallSurvey?.():null;
    const ridge=G.state.mapId==="emberRidge"?G.ridgeSurvey?.():null;
    const marsh=G.state.mapId==="sunkenMarsh"?G.marshSurvey?.():null;
    const deliveryHandoff = G.state.delivery?.complete && campaign.chapter <= 1 && !campaign.complete && !G.state.expeditionRun;
    return `<section class="field-dashboard journey-home">
      <article class="journey-hero"><span class="eyebrow">${escapeHtml(goal.kind === "story" ? progress.label : goal.label)}</span><h2>${escapeHtml(goal.short)}</h2>
        ${goal.kind === "request" ? `<h3>${escapeHtml(goal.title)}</h3>` : ""}<p>${escapeHtml(goal.objective)}</p>
        ${goal.reason && goal.kind !== "story" ? `<p>${escapeHtml(goal.reason)}${goal.reward ? ` Thanks: ${escapeHtml(goal.reward)}.` : ""}</p>` : ""}
        <div class="story-progress"><span style="width:${Math.min(100,100*progress.value/Math.max(1,progress.total))}%"></span></div>
        ${goal.kind !== "story" ? `<small>${escapeHtml(progress.label)}</small>` : ""}
        <div class="journey-hero-actions">${goal.kind === "request" ? `<button data-follow-request="${goal.requestId}">Show the way</button><button data-stop-request>Set aside</button>` : goal.kind === "mark" ? `<button data-act="mark-practice-trail">Trace this road</button><button data-mark-practice="">Set aside</button>` : `<button data-act="current-trail">Show the way</button>`}
          ${goal.kind !== "story" ? `<button data-act="follow-trail">Follow the main story</button>` : ""}<button data-menu-route="story">Story so far</button></div></article>
      ${deliveryHandoff ? `<article class="journey-road"><strong>☀ The Long Way Home · Complete</strong><p>Your parcels reached Sunrise. Keep building your town, try a Manyfold crossing, or follow the next adventure above. The west road connects the quay, bridge, lanterns, Orchard Road and Greenfield.</p><button data-menu-route="town">Small promises · visit your neighbours</button></article>` : ""}
      ${glasswater?`<article class="journey-road"><span class="eyebrow">THE TRUE MERIDIAN</span><h3>${glasswater.aligned?"A road beneath the reflection":"The blind sundial"}</h3><p>${glasswater.aligned?`The central shelf has opened into a straight southern road. ${G.hasWorldMark("light")?"Your Lantern Mark opens Titan Grave's southern gate.":"The Lantern Mark is still required at Titan Grave's gate."}`:glasswater.prism?"Bring the Glasswater Prism to the sundial north of the crossroads to reveal the middle road.":"Search the eastern shelf for the Glasswater Prism. The sundial north of the crossroads has a socket waiting for it."}</p><p>${glasswater.aligned?"Rest at the southwest caravan fire."+(glasswater.pending?" Your Meridian Keepsake waits beside the sundial; collect it for 6 town spirit.":""):"The eastern loop reaches the southern gate even before the shortcut opens. Rest at the southwest caravan fire."}</p></article>`:""}
      ${shattercoast?`<article class="journey-road"><span class="eyebrow">THE TIDEGLASS CHRONICLE</span><h3>${shattercoast.complete?"Four answers, one shore":"What the guardians left behind"}</h3><p>${shattercoast.gathered}/4 coastal keepsakes gathered. ${shattercoast.complete?(shattercoast.pending?"Your Tideglass Chronicle waits beside the cairn; collect it for 1 star and 8 town spirit.":"The tideglass cairn north of the coliseum remembers their lessons."):`Visit the four trial roads and bring their keepsakes to the tideglass cairn just northeast of the coliseum. ${shattercoast.missing.length?`Still waiting: ${escapeHtml(shattercoast.missing.join(", "))}.`:"All four are ready."}`}</p><p>The north road continues to Frostbell. The four approach plaques name each guardian's ward and safe answer.</p></article>`:""}
      ${G.state.mapId==="frostbellTundra"?`<article class="journey-road"><span class="eyebrow">THE FROZEN BELFRY</span><h3>${G.hasWorldMark("echo")?"Bongle's note holds the ice":"Listen for the second note"}</h3><p>${G.hasWorldMark("echo")?"Resonant ice now joins the north shore of both southern lakes to the lower causeway. Follow the golden chimes for a quicker route between the caravan side, the eastern road, and the Frostbell Chime.":"The southern arrival road meets the east road to Stormspine. Bell arches mark broad lake crossings; the southern causeway leads to a Frostbell Chime."} Rest at the western caravan fire.</p>${G.hasWorldMark("echo")?"":`<p>Bongle waits northeast. Light attacks break his ward. Watch each filling bell rim and strike a chosen echo to rest it, then walk through its quiet space while his main note rings.</p>`}${G.hasWorldMark("echo")?`<p>Bongle's Clapper returns an extra mana when a chain connects three foes, but paid area arts cost 1 more. His Clear Echo Mark helps the chain reach its next voice.</p><button data-formlab-view="keepsakes" data-keepsake-inspect="clapper">Weigh Bongle's gift</button>`:""}</article>`:""}
      ${G.state.mapId==="stormspinePeaks"?`<article class="journey-road"><span class="eyebrow">THE LANTERN PASSES</span><h3>${G.hasWorldMark("light")?"Mallow lights the long way home":"A promise in every light"}</h3><p>${G.hasWorldMark("light")?"The brass lamps now shine and two golden cuts run through the southern ridges. Take them between the high road and lower Stormglass trail.":"Follow the unlit lanterns along the southern trail for Stormglass, or take the northern pass to Mallow's summit."} The western camp restores your strength. The eastern road to Titan Grave requires Bongle's Echo Mark.</p>${G.hasWorldMark("light")?"":`<p>Dark attacks break Mallow's ward. Strike a lantern destination to send its warm circle across the storm lanes, then walk with the light or step around each bolt.</p>`}${G.hasWorldMark("light")?`<p>Mallow's Ember lets a paid area cast snuff one nearby hostile shot, but chain arts cost 1 more mana. His Lantern Circle Mark still widens the area itself.</p><button data-formlab-view="keepsakes" data-keepsake-inspect="ember">Weigh Mallow's gift</button>`:""}</article>`:""}
      ${G.state.mapId==="titanGrave"?`<article class="journey-road"><span class="eyebrow">THE WORLDBEARER'S ROAD</span><h3>${G.hasWorldMark("heart")?"The last road leads home":"A heartbeat beneath the stone"}</h3><p>${G.hasWorldMark("heart")?"The heartlit arch at the southern edge returns to Greenfield beside the Final Firmament. Walk through when you are ready to prepare for the last exam; the road works both ways.":"The Last Worldbearer waits in the northeast heart chamber. Five memorials along the southern pilgrim road remember the guardians already freed."} The western caravan fire restores you; the northern spine returns to Glasswater.</p>${G.hasWorldMark("heart")?"":`<p>Blunt attacks break his ward. Strike a loose bridge stone to rebuild a crossing over his fault, or walk around its end, and step clear of his falling weight.</p>`}${G.hasWorldMark("heart")?`<p>Atlas's Lodestone adds a ward point to matching melee and area hits, but dash arts recover 25% later. His Worldheart Mark still strengthens their shove.</p><button data-formlab-view="keepsakes" data-keepsake-inspect="lodestone">Weigh Atlas's gift</button>`:""}</article>`:""}
      ${G.state.mapId==="rootdeepHollow"?`<article class="journey-road"><span class="eyebrow">THE SILVER ROADS</span><h3>${G.hasWorldMark("thread")?"Tess stitches the hollow together":"Every chamber has a thread"}</h3><p>${G.hasWorldMark("thread")?"Woven passages cross both lower root walls. Follow the pale threads for a quicker return toward the eastern road and southern silk cache.":"Wide gaps join the root chambers. The northeast loom belongs to Tess; follow the southern road for Rootdeep Silk."} The southwest caravan fire remains a safe place to recover.</p><p>${glasswaterProgress?.aligned?"The eastern exit returns to Glasswater's awakened sundial.":glasswaterProgress?.prism?"The eastern exit leads to Glasswater; bring its Prism to the sundial north of the crossroads.":"The eastern exit offers an optional Glasswater detour: find the Prism and awaken its sundial shortcut."} ${G.hasWorldMark("light")?"Your Lantern Mark opens its southern Titan gate.":"Its southern Titan gate opens after the Lantern Mark."}</p>${G.hasWorldMark("thread")?"":`<p>Dark attacks break Tess's ward. Strike a silk knot before the traveling bead reaches its junction to guide its next strand, then approach along the slack road.</p>`}${G.hasWorldMark("thread")?`<p>Tess's Spindle connects one more foe in a chain, while projectile arts recover 25% later. Her Silver Thread Mark still adds a ricochet to projectiles.</p><button data-formlab-view="keepsakes" data-keepsake-inspect="spindle">Weigh Tess's gift</button>`:""}</article>`:""}
      ${G.state.mapId==="hangingGardens"?`<article class="journey-road"><span class="eyebrow">THE MASON'S TERRACES</span><h3>${G.hasWorldMark("stone")?"The Mason's roads rise again":"Gardens held in patient hands"}</h3><p>${G.hasWorldMark("stone")?"Stone steps now cross both western channels near the caravan side. They make a direct return between the upper terrace, middle road, and southern promenade.":"Broad bridges cross the two channels. The northern terrace leads to the Old Mason; the southern promenade holds the Garden Keystone."} Rest at the southwest caravan fire.</p>${G.hasWorldMark("stone")?"":`<p>Blunt attacks break the Mason's ward. Strike his track handle to slide solid stone cover into a stone lane, then approach through the opened path.</p>`}${G.hasWorldMark("stone")?`<p>Mason's Plumbline lengthens the guard after a melee hit, but dash arts cost 1 more mana. His Patient Stone Mark widens the swing that earns it.</p><button data-formlab-view="keepsakes" data-keepsake-inspect="plumbline">Weigh the Mason's gift</button>`:""}</article>`:""}
      ${G.state.mapId==="windscarCanyon"?`<article class="journey-road"><span class="eyebrow">THE TWO CANYON ROADS</span><h3>${G.hasWorldMark("sky")?"Aurelia gives the wind back":"Beneath the Sovereign's wings"}</h3><p>${G.hasWorldMark("sky")?"The feather pennants east of the caravan fire and on the northern high road now carry you between their landings. Walk up and interact to ride; clear danger from both ends first. Every form can travel on the wind.":"Take the northern traverse toward the Sky Sovereign's northeast perch, or explore the southern loop for the Windscar Feather. The silent feather pennants await Aurelia's Sky Mark."}</p><p>The southwest caravan fire restores hearts and mana. The middle road connects Sunstep Prairie to the Hanging Gardens.</p>${G.hasWorldMark("sky")?`<p>Sovereign's Plume is ready: dash arts recover 25% sooner, while area arts take 25% longer. Carry it alongside a World Mark.</p><button data-formlab-view="keepsakes" data-keepsake-inspect="plume">Weigh Aurelia's gift</button>`:""}</article>`:""}
      ${prairie?`<article class="journey-road"><span class="eyebrow">THE SUNSTEP COURIER CIRCUIT</span><h3>${prairie.active?`${prairie.active.step}/4 checkpoints · ${Math.ceil(prairie.active.time)} seconds left`:"A delivery before sundown"}</h3><p>${prairie.active?`Next: ${escapeHtml(prairie.active.next)}.`:"Start at the desk just east of the caravan camp. Visit the northwest, northeast, and south meadow pennants, then return within 45 seconds. Form changes and dash arts are welcome."}</p><p>${prairie.best?`Personal best: ${prairie.best.toFixed(2)}s. `:""}${prairie.pending?"Your Courier Satchel waits on the ground beside the caravan desk. Walk over it to collect 6 town spirit; your personal best is already saved.":prairie.done?"First delivery reward claimed; race again to improve your time.":"First successful delivery earns 6 town spirit."}</p></article>`:""}
      ${mistwood?`<article class="journey-road"><span class="eyebrow">THE THREE TRAIL BELLS</span><h3>${mistwood.open?"The middle road remembers":"A voice between the trees"}</h3><p>${mistwood.bells}/3 bells restored</p><p>${mistwood.open?`The central shortcut is open. ${mistwood.pending?"Your Trail Bell Keepsake waits beside the last bell you rang; collect it for 6 town spirit. ":""}${G.state.items.includes("trophy-heartwood-crown")?"The southeast clearing is quiet":"The Treant keeps the southeast clearing"}; the northwest pantry still offers a bite for the road.`:"Explore the northwest, northeast, and southwest clearings. Ring each bell after clearing nearby danger to open the middle road and earn a one-time recovery and 6 town spirit."}</p>${G.state.items.includes("trophy-heartwood-crown")?"":`<p>Blunt attacks break the Treant's ward. Leave the marked root circles before they bloom, dodge his charge sideways, then strike while he catches his breath.</p>`}</article>`:""}
      ${marsh?`<article class="journey-road"><span class="eyebrow">THE OLD FERRY MARSH</span><h3>${marsh.queen?"The court is quiet":"A choice of approaches"}</h3><p>${marsh.sluices}/2 sluices open · ${marsh.salvagePending?"Old Ferry Token waits beside the wreck":marsh.salvage?"Wreck keepsake collected":"Northwest wreck unexplored"}</p>${marsh.sluiceGifts?`<p>${marsh.sluiceGifts} waterway ${marsh.sluiceGifts===1?"bundle waits":"bundles wait"} beside the open sluices. Walk over each for 2 town spirit; the Queen’s ward is already weakened.</p>`:""}<p>${marsh.queen?"The side banks still hold their stories. Return to Sunrise with the pearl when you’re ready.":"Challenge the Queen on the west bank, or clear the north and south sluices to weaken her ward first. A small form can investigate the wreck."}</p></article>`:""}
      ${ridge?`<article class="journey-road"><span class="eyebrow">THE LAST WATCH</span><h3>${ridge.active?escapeHtml(ridge.active.name):ridge.knight?"Dawn on the ridge":"A light for the road"}</h3><p>${ridge.lit}/2 watchfires lit${ridge.active?` · ${ridge.active.remaining} guards remain`:""}</p><p>${ridge.active?"Finish the watchfire fight to restore your hearts and mana, then collect its lantern for 3 town spirit.":`${ridge.knight?"The eastern court is quiet":"The Knight waits in the eastern court"}. Optional watchfires to the north and south offer guarded fights and a one-time recovery.${ridge.knight?"":" Dark magic cracks his ward."}`}</p>${ridge.pending?`<p>${ridge.pending} watchfire ${ridge.pending===1?"lantern waits":"lanterns wait"} beside the lit fires. Walk over each for 3 town spirit.</p>`:""}</article>`:""}
      ${starfall?`<article class="journey-road"><span class="eyebrow">THE LOST OBSERVATORY</span><h3>${starfall.instrument?"A road through the dark":starfall.aligned===3?"Return to the star instrument":"Three windows on the sky"}</h3><p>${starfall.aligned}/3 lenses restored · ${starfall.pending?"Fallen Star Thread waits beside the instrument":starfall.thread?"Fallen Star Thread collected":starfall.remaining.map(escapeHtml).join(" · ")||"The central instrument is ready"}</p><p>Dawn lies northwest, Dusk northeast, and Midnight southeast. The instrument waits at the south end of the central hall; mooncake rests in the southwest gallery.</p></article>`:""}
      ${grove?`<article class="journey-road"><span class="eyebrow">SOMEWHERE TO RETURN</span><h3>${grove.planted?"The shelter grows again":grove.seed?"Bring the seed home":"A whisper in the clearing"}</h3><p>${grove.planted?"A young tree shelters the western path. Its roots have opened a crossing through the central curtain."+(grove.pending?" Your Shelter Keepsake waits beside the tree; walk over it for 6 town spirit.":""):grove.seed?"Plant the Whispering Seed at the southwest stump to restore the shelter and open the central shortcut. The northern passage leads across the root curtain.":"Find the Whispering Seed in the southeast clearing. The old shelter stump waits in the southwest; moonberry pie rests along the western path."}</p></article>`:""}
      ${buildBossPreparation()}
      ${goal.guide === "mastery" ? buildLessonBook() : ""}
      <article class="field-card field-mastery"><div class="field-card-heading"><div><small>ACTIVE MASTERY</small><h3>${form.icon} ${escapeHtml(form.name)} · Level ${G.formLevel(form.id)}</h3></div>
        <button data-menu-route="quests">Lessons</button></div>${lessonHtml}${reward?`<p class="next-reward">${escapeHtml(reward.reward)}</p>`:""}</article>
      <article class="field-card field-build"><div class="field-card-heading"><div><small>YOUR COMBINATION</small><h3>${escapeHtml(form.passive?.name||form.name)}</h3></div><button data-menu-route="forms">Change form</button></div>
        <p>${escapeHtml(form.passive?.text||form.passive?.description||"Mix a borrowed art with your form's basic move.")}</p>${carriedMark ? `<p class="field-carried-mark">${carriedMark.icon} ${escapeHtml(carriedMark.name)} · ${escapeHtml(carriedMark.effect)}</p>` : ""}${carriedKeepsake ? `<p class="field-carried-mark">${carriedKeepsake.icon} ${escapeHtml(carriedKeepsake.name)} · ${escapeHtml(carriedKeepsake.gain)} ${escapeHtml(carriedKeepsake.price)}</p>` : ""}<div class="field-arts">${artButtons}</div></article>
      <article class="field-card field-place"><div><small>ROADS FROM HERE</small><h3>${escapeHtml(mapName)}</h3><p>${routes.map(route=>`${route.direction} · ${route.reason?"🔒 ":""}${escapeHtml(route.name)}`).join("<br>")}</p></div><button data-act="local-map">Local map</button></article>
      ${G.expeditionUnlocked()?`<button class="journey-crossing" data-menu-route="expedition"><span>◇ A different adventure</span><strong>Explore the Manyfold</strong><small>Borrow a power. Try a combination. Bring something home.</small></button>`:""}
    </section>`;
  }

  function buildStoryTab() {
    const goal = G.storyGoal();
    const story = G.ensureStory();
    const progress = goal.progress || { value: 0, total: 1, label: "JOURNEY" };
    const percent = Math.round(100 * progress.value / Math.max(1, progress.total));
    const chapterCards = G.STORY_CHAPTERS.map((chapter, index) => {
      const reached = index <= goal.chapter || story.seenChapters.includes(index);
      const current = index === goal.chapter;
      return `<article class="story-chapter-chip ${current ? "current" : reached ? "reached" : "locked"}" style="--chapter-color:${chapter.color}">
        <span>${reached ? chapter.icon : "◇"}</span><div><small>ACT ${index + 1}</small>
        <strong>${current ? escapeHtml(chapter.title) : reached ? escapeHtml(chapter.title) : "Unwritten"}</strong></div>
      </article>`;
    }).join("");
    return `<button data-menu-route="field">← Back to your journey</button><section class="journey-dashboard" style="--chapter-color:${goal.act.color}">
      <div class="journey-current"><div class="story-act-mark">${goal.act.icon}</div><div><span class="eyebrow">ACT ${goal.chapter + 1} · MAIN STORY</span>
        <h2>${escapeHtml(goal.act.title)}</h2><p>${escapeHtml(goal.act.thesis)}</p></div></div>
      <div class="story-objective journey-next">
        <span class="eyebrow">${goal.complete ? "EPILOGUE" : "NEXT STEP"}</span>
        <h3>${escapeHtml(goal.title)}</h3><p>${escapeHtml(goal.objective)}</p>
        <div class="story-why">${escapeHtml(goal.reason)}</div>
        <div class="story-progress"><span style="width:${percent}%"></span></div>
        <div class="story-progress-label"><strong>${escapeHtml(progress.label)}</strong><span>${progress.value}/${progress.total}</span></div>
        <div class="story-actions"><button data-act="story-map">🧭 Show the way</button><button data-act="story-recap">↺ Story recap</button>
          ${goal.complete ? `<button data-act="story-ending-replay">☀ Replay ending</button>` : ""}</div>
      </div>
    </section>
    <section class="journey-strip"><div class="story-section-heading"><span class="eyebrow">YOUR STORY</span><h2>Six acts, one road</h2></div>
      <div class="story-chapter-strip">${chapterCards}</div></section>
    <section class="journey-shortcuts" aria-label="Other adventures">
      <button data-menu-route="quests"><span>⭐</span><strong>Mastery</strong><small>Lessons from every form</small></button>
      <button data-menu-route="map"><span>🧭</span><strong>World</strong><small>Roads, posts, and echoes</small></button>
      ${G.townUnlocked && G.townUnlocked() ? `<button data-menu-route="town"><span>☀</span><strong>Town</strong><small>Build a place together</small></button>` : ""}
      ${G.expeditionUnlocked && G.expeditionUnlocked() ? `<button data-menu-route="expedition"><span>♢</span><strong>Manyfold</strong><small>A road that changes</small></button>` : ""}
    </section>`;
  }

  function buildMenu() {
    const focusMemory = G.menuController.snapshot(menuEl);
    if (G.state.expeditionRun && !["forms", "quests"].includes(activeTab)) {
      activeTab = "expedition";
    }
    if (activeTab === "town" && !(G.townUnlocked && G.townUnlocked())) activeTab = "forms";
    if (activeTab === "gauntlet" && !(G.gauntletUnlocked && G.gauntletUnlocked())) activeTab = "forms";
    if (activeTab === "expedition" && !(G.expeditionUnlocked && G.expeditionUnlocked())) activeTab = "forms";
    if (activeTab === "board" && !(G.heroBoardUnlocked && G.heroBoardUnlocked())) activeTab = "forms";
    const sections = menuSections();
    const section = activeMenuSection(sections);
    const routeTabs = section.routes;
    let html = `<header class="menu-console-header"><div class="menu-title"><h1>${escapeHtml(G.state.mapDef.name || "Patchling’s Quest")}</h1><span>⭐ ${G.state.stars}</span></div>
      <div class="menu-tabs" aria-label="Pause menu sections">${sections.map((item) =>
        `<button data-menu-section="${item.id}" data-menu-route="${item.routes[0][0]}" data-nav-zone="sections" class="${section.id === item.id && !settingsOpen ? "active" : ""}"><span>${item.icon}</span>${item.label}</button>`).join("")}
      </div>${!settingsOpen && section.id === "challenges" && routeTabs.length > 1 ? `<div class="menu-route-tabs" aria-label="${escapeHtml(section.label)} pages">${routeTabs.map(([route, label]) =>
        `<button data-menu-route="${route}" data-nav-zone="routes" class="${activeTab === route ? "active" : ""}">${label}</button>`).join("")}</div>` : ""}</header>
      <div class="menu-body ${settingsOpen ? "settings-body" : activeTab === "map" ? "atlas-body" : activeTab === "forms" ? "form-lab-body" : activeTab === "story" ? "story-body" : activeTab === "field" ? "field-body" : ""}">`;

    if (settingsOpen) html += buildSettingsPanel();
    else {
      if (activeTab === "field") html += buildFieldTab();
      if (activeTab === "story") html += buildStoryTab();
      if (activeTab === "forms") html += buildFormLab();
      if (activeTab === "quests") html += buildQuestsTab();
      if (activeTab === "map") html += buildWayfinderTab();
      if (activeTab === "town") html += buildTownTab();
      if (activeTab === "gauntlet") html += buildGauntletTab();
      if (activeTab === "expedition") html += buildExpeditionTab();
      if (activeTab === "board") html += buildHeroBoardTab();
    }

    html += `</div>
      <div class="menu-footer">
        <button data-act="resume" data-nav-zone="footer">▶ Return to adventure</button>
        <div class="controller-hints" aria-hidden="true"><span>LB/RB PAGE</span><span>✚ MOVE</span><span>A SELECT</span><span>B BACK</span><span>R-STICK SCROLL</span></div>
        <button data-act="settings" data-nav-zone="footer" class="settings-btn">${settingsOpen ? "← Back" : "⚙ Settings"}</button>
      </div>`;

    menuEl.innerHTML = html;

    if (activeTab === "map" && atlasView === "local") drawLocalAtlas();
    if (activeTab === "forms") drawFormPreviews(true);

    // Major sections stay few and stable; their smaller route row contains
    // related destinations such as Story/Mastery or Atlas/Town/Hero Board.
    menuEl.querySelectorAll("[data-menu-section]").forEach((button) =>
      button.addEventListener("click", () => changeMenuRoute(button.dataset.menuRoute)));
    menuEl.querySelectorAll("[data-menu-route]:not([data-menu-section])").forEach((button) =>
      button.addEventListener("click", () => changeMenuRoute(button.dataset.menuRoute)));
    menuEl.querySelectorAll("[data-quick-mix]").forEach((button) =>
      button.addEventListener("click", () => {
        const slot = Number(button.dataset.quickMix);
        closeMenu();
        openArtMixer(slot);
      }));
    menuEl.querySelectorAll("[data-prep-art]").forEach(button=>button.addEventListener("click",()=>{
      if(G.equipBossPreparation(button.dataset.prepArt,Number(button.dataset.prepSlot))){btnCache="";buildMenu();}
    }));
    const currentTrail=menuEl.querySelector('[data-act="current-trail"]');
    if(currentTrail)currentTrail.addEventListener("click",()=>{closeMenu();G.requestGuidance(false);});
    const reports=menuEl.querySelector('[data-act="introduce-reports"]');
    if(reports)reports.addEventListener('click',()=>{if(G.introduceIncidents())changeMenuRoute('map');});
    const followTrail=menuEl.querySelector('[data-act="follow-trail"]');
    const markTrail=menuEl.querySelector('[data-act="mark-practice-trail"]');
    if(markTrail)markTrail.addEventListener("click",()=>{closeMenu();G.requestGuidance(false);});
    if(followTrail)followTrail.addEventListener("click",()=>{G.followSunriseRequest?.(null);closeMenu();G.requestGuidance(false);});
    menuEl.querySelectorAll("[data-follow-request]").forEach(button=>button.addEventListener("click",()=>{
      if(G.followSunriseRequest(button.dataset.followRequest)){closeMenu();G.requestGuidance(false);}
    }));
    menuEl.querySelectorAll("[data-stop-request]").forEach(button=>button.addEventListener("click",()=>{G.followSunriseRequest(null);buildMenu();}));
    const localMap=menuEl.querySelector('[data-act="local-map"]');
    if(localMap)localMap.addEventListener("click",()=>{atlasView="local";changeMenuRoute("map");});
    const storyMap = menuEl.querySelector('[data-act="story-map"]');
    if (storyMap) storyMap.addEventListener("click", () => {
      const goal = G.storyGoal();
      activeTab = "map";
      atlasView = "world";
      atlasSelectedId = G.wayfinderRegionInfo(goal.mapId) ? goal.mapId : "overworld";
      buildMenu();
      menuEl.scrollTop = 0;
    });
    const storyRecap = menuEl.querySelector('[data-act="story-recap"]');
    if (storyRecap) storyRecap.addEventListener("click", () => {
      closeMenu();
      G.playStoryRecap(false);
    });
    const endingReplay = menuEl.querySelector('[data-act="story-ending-replay"]');
    if (endingReplay) endingReplay.addEventListener("click", () => {
      closeMenu();
      G.playStoryEnding(true);
    });
    menuEl.querySelectorAll("[data-formlab-view]").forEach((button) =>
      button.addEventListener("click", () => {
        activeTab = "forms";
        settingsOpen = false;
        formLabView = button.dataset.formlabView;
        if (button.dataset.keepsakeInspect && G.KEEPSAKES.some(k => k.id === button.dataset.keepsakeInspect))
          labKeepsakeId = button.dataset.keepsakeInspect;
        if (formLabView === "roster") formRosterView = "roster";
        labFormId = G.formUnlocked(labFormId) ? labFormId : G.state.formId;
        labSkinId = G.selectedFormSkin(labFormId)?.id || "classic";
        buildMenu();
      }));
    menuEl.querySelectorAll("[data-roster-view]").forEach((button) =>
      button.addEventListener("click", () => {
        formRosterView = button.dataset.rosterView;
        buildMenu();
        menuEl.scrollTop = 0;
      }));
    menuEl.querySelectorAll("[data-form-select]").forEach((button) =>
      button.addEventListener("click", () => {
        labFormId = button.dataset.formSelect;
        labNativeArt = false;
        if (formLabView === "roster" && formRosterView === "path") formRosterView = "roster";
        labSkinId = G.selectedFormSkin(labFormId)?.id || "classic";
        labAbilityId = null;
        buildMenu();
      }));
    menuEl.querySelectorAll("[data-mastery-form]").forEach((button) =>
      button.addEventListener("click", () => { masteryFormId = button.dataset.masteryForm; buildMenu(); }));
    menuEl.querySelectorAll("[data-legend-facet]").forEach((button) =>
      button.addEventListener("click", () => {
        G.setLegendFacet(labFormId, button.dataset.legendFacet);
        G.sfx.play("menu");
        buildMenu();
      }));
    menuEl.querySelectorAll("[data-world-mark]").forEach((button) =>
      button.addEventListener("click", () => {
        if (G.attuneWorldMark(button.dataset.worldMark || null)) buildMenu();
      }));
    menuEl.querySelectorAll("[data-mark-practice]").forEach(button => button.addEventListener("click", () => {
      const id = button.dataset.markPractice || null;
      if (!G.followWorldMarkPractice(id)) return;
      if (id) { closeMenu(); G.requestGuidance(false); }
      else buildMenu();
    }));
    menuEl.querySelectorAll('[data-keepsake-select]').forEach(button => button.addEventListener('click', () => {
      if (!G.KEEPSAKES.some(k => k.id === button.dataset.keepsakeSelect)) return;
      labKeepsakeId = button.dataset.keepsakeSelect;
      buildMenu();
      menuEl.querySelector('.keepsake-inspector')?.scrollIntoView?.({ block: 'nearest' });
    }));
    menuEl.querySelectorAll("[data-keepsake]").forEach(button => button.addEventListener("click", () => {
      if (G.carryKeepsake(button.dataset.keepsake || null)) {
        btnCache = ""; G.sfx.play("menu"); buildMenu();
        if (G.input.hasGamepad) G.menuController.setFocus(menuEl,
          menuEl.querySelector(`[data-keepsake-select="${button.dataset.keepsake || labKeepsakeId}"]`));
      }
    }));
    const legendGuide = menuEl.querySelector("[data-legend-guide]");
    if (legendGuide) legendGuide.addEventListener("click", () => {
      const formId = legendGuide.dataset.legendGuide;
      closeMenu();
      G.guideToLegendEcho(formId);
    });
    menuEl.querySelectorAll("[data-loadout-slot]").forEach((button) =>
      button.addEventListener("click", () => { labSlot = Number(button.dataset.loadoutSlot); labNativeArt = false; labAbilityId = G.getLoadout(labFormId)[labSlot]; buildMenu(); }));
    menuEl.querySelectorAll("[data-native-art]").forEach(button=>button.addEventListener("click",()=>{
      labNativeArt=true;buildMenu();menuEl.querySelector('.ability-inspector')?.scrollIntoView?.({block:'nearest'});
    }));
    menuEl.querySelectorAll("[data-lesson]").forEach(button => button.addEventListener("click", () => {
      if (G.prepareMasteryLesson(button.dataset.lesson, Number(button.dataset.lessonSlot))) {
        btnCache = "";
        G.ui.toast("Lesson followed. Wear the lesson’s form to earn its mastery.", 3);
        buildMenu();
      }
    }));
    const automaticLesson = menuEl.querySelector("[data-lesson-auto]");
    if (automaticLesson) automaticLesson.addEventListener("click", () => {
      G.state.lessonQuestId = null; G.saveGame(); buildMenu();
    });
    menuEl.querySelectorAll("[data-recipe-save], [data-recipe-recall]").forEach(button => button.addEventListener("click", () => {
      const saving = button.dataset.recipeSave !== undefined;
      const ok = saving ? G.saveMixRecipe(button.dataset.recipeForm, Number(button.dataset.recipeSave)) :
        G.recallMixRecipe(button.dataset.recipeForm, Number(button.dataset.recipeRecall));
      if (ok) { btnCache = ""; G.ui.toast(saving ? "Recipe tucked away." : "Recipe recalled."); buildMenu(); }
    }));
    const restoreDefaultLoadout = menuEl.querySelector('[data-act="restore-default-loadout"]');
    if (restoreDefaultLoadout) restoreDefaultLoadout.addEventListener("click", () => {
      const restored = G.restoreDefaultLoadout(labFormId);
      labNativeArt = false;
      labAbilityId = restored[labSlot] || restored[1] || null;
      btnCache = "";
      G.sfx.play("pickup");
      G.ui.toast(`↺ ${G.forms[labFormId].name}'s own moves restored.`, 2.2);
      buildMenu();
    });
    menuEl.querySelectorAll("[data-ability-damage]").forEach((button) =>
      button.addEventListener("click", () => { labDamageFilter = button.dataset.abilityDamage; labNativeArt=false; buildMenu(); }));
    menuEl.querySelectorAll("[data-ability-style]").forEach((button) =>
      button.addEventListener("click", () => { labStyleFilter = button.dataset.abilityStyle; labNativeArt=false; buildMenu(); }));
    const boostedArts = menuEl.querySelector("[data-ability-boosted]");
    if (boostedArts) boostedArts.addEventListener("click", () => { labBoostedOnly = !labBoostedOnly; labNativeArt=false; buildMenu(); });
    menuEl.querySelectorAll("[data-ability-select]").forEach((button) =>
      button.addEventListener("click", () => { labAbilityId = button.dataset.abilitySelect; labNativeArt=false; buildMenu(); }));
    const equipAbility = menuEl.querySelector('[data-act="equip-ability"]');
    if (equipAbility) equipAbility.addEventListener("click", () => {
      if(!(G.systemIntroduced?.("mix")!==false) || labNativeArt || labSlot<1 || labSlot>G.forms[labFormId].slots || !G.availableAbilities().includes(labAbilityId))return;
      const lo = G.getLoadout(labFormId);
      lo[labSlot] = labAbilityId;
      btnCache = "";
      G.saveGame();
      buildMenu();
    });
    menuEl.querySelectorAll("[data-skin-preview]").forEach((button) =>
      button.addEventListener("click", () => { labSkinId = button.dataset.skinPreview; buildMenu(); }));
    const equipSkin = menuEl.querySelector('[data-act="equip-skin"]');
    if (equipSkin) equipSkin.addEventListener("click", () => {
      G.selectFormSkin(labFormId, labSkinId);
      buildMenu();
    });
    const hdPilot = menuEl.querySelector('[data-act="hd-pilot"]');
    if (hdPilot) hdPilot.addEventListener("click", () => {
      G.setHdPilot(!G.hdPilot);
      buildMenu();
    });
    menuEl.querySelectorAll("[data-atlas-view]").forEach((button) =>
      button.addEventListener("click", () => {
        atlasView = button.dataset.atlasView;
        buildMenu();
      }));
    menuEl.querySelectorAll("[data-map-node]").forEach((button) =>
      button.addEventListener("click", () => {
        atlasSelectedId = button.dataset.mapNode;
        buildMenu();
      }));
    menuEl.querySelectorAll("[data-pin]").forEach((b) =>
      b.addEventListener("click", () => { G.toggleQuestPin(b.dataset.pin); buildMenu(); }));
    const clearPins = menuEl.querySelector('[data-act="clear-pins"]');
    if (clearPins) clearPins.addEventListener("click", () => { G.clearQuestPins(); buildMenu(); });
    menuEl.querySelectorAll("[data-become]").forEach((b) =>
      b.addEventListener("click", () => { G.setForm(b.dataset.become); buildMenu(); }));
    menuEl.querySelectorAll("[data-form-echo-guide]").forEach((b) =>
      b.addEventListener("click", () => {
        const formId = b.dataset.formEchoGuide;
        closeMenu();
        G.guideToFormEcho(formId);
      }));
    menuEl.querySelectorAll("[data-costume]").forEach((b) =>
      b.addEventListener("click", () => { G.selectCostume(b.dataset.costume); buildMenu(); }));
    const foundTown = menuEl.querySelector('[data-act="found-town"]');
    if (foundTown) foundTown.addEventListener("click", () => {
      const town = G.ensureTown();
      const name = prompt("Name your town:", town.name || "Sunrise Town");
      G.foundTown(name || town.name);
      buildMenu();
    });
    const renameTown = menuEl.querySelector('[data-act="rename-town"]');
    if (renameTown) renameTown.addEventListener("click", () => {
      const town = G.ensureTown();
      const name = prompt("Rename your town:", town.name);
      if (name) G.renameTown(name);
      buildMenu();
    });
    const festival = menuEl.querySelector('[data-act="festival"]');
    if (festival) festival.addEventListener("click", () => {
      G.holdTownFestival();
      buildMenu();
    });
    menuEl.querySelectorAll("[data-town-project]").forEach((button) =>
      button.addEventListener("click", () => {
        G.buyTownProject(button.dataset.townProject);
        buildMenu();
      }));
    const sponsorResident = menuEl.querySelector('[data-act="sponsor-resident"]');
    if (sponsorResident) sponsorResident.addEventListener("click", () => {
      G.sponsorTownResident();
      buildMenu();
    });
    const beautifyTown = menuEl.querySelector('[data-act="beautify-town"]');
    if (beautifyTown) beautifyTown.addEventListener("click", () => {
      G.beautifyTown();
      buildMenu();
    });
    const townFeast = menuEl.querySelector('[data-act="town-feast"]');
    if (townFeast) townFeast.addEventListener("click", () => {
      G.hostTownFeast();
      buildMenu();
    });
    const visitTown = menuEl.querySelector('[data-act="visit-town"]');
    if (visitTown) visitTown.addEventListener("click", () => {
      if (G.visitTown()) closeMenu();
    });
    const startGauntlet = menuEl.querySelector('[data-act="start-gauntlet"]');
    if (startGauntlet) startGauntlet.addEventListener("click", () => {
      if (G.startGauntlet(gauntletCountChoice, gauntletRecoveryChoice)) closeMenu();
    });
    menuEl.querySelectorAll('[data-gauntlet-count]').forEach((button) =>
      button.addEventListener("click", () => { gauntletCountChoice = button.dataset.gauntletCount; buildMenu(); }));
    const gauntletRecovery = menuEl.querySelector('[data-gauntlet-recovery]');
    if (gauntletRecovery) gauntletRecovery.addEventListener("click", () => {
      gauntletRecoveryChoice = !gauntletRecoveryChoice;
      buildMenu();
    });
    const startExpedition = menuEl.querySelector('[data-act="start-expedition"]');
    if (startExpedition) startExpedition.addEventListener("click", () => {
      if (G.startManyfoldExpedition(expeditionLengthChoice)) { activeTab = "expedition"; buildMenu(); }
    });
    menuEl.querySelectorAll('[data-expedition-length]').forEach((button) =>
      button.addEventListener("click", () => { expeditionLengthChoice = button.dataset.expeditionLength; buildMenu(); }));
    menuEl.querySelectorAll("[data-expedition-route]").forEach((button) =>
      button.addEventListener("click", () => {
        if (!G.chooseExpeditionRoute(button.dataset.expeditionRoute)) return;
        if (G.state.expeditionRun && G.state.expeditionRun.phase === "battle") closeMenu();
        else buildMenu();
      }));
    menuEl.querySelectorAll("[data-expedition-draft]").forEach((button) =>
      button.addEventListener("click", () => {
        const slot = button.dataset.expeditionSlot;
        if (G.chooseExpeditionDraft(Number(button.dataset.expeditionDraft), slot === undefined ? undefined : Number(slot))) buildMenu();
      }));
    const abandonExpedition = menuEl.querySelector('[data-act="abandon-expedition"]');
    if (abandonExpedition) abandonExpedition.addEventListener("click", () => {
      G.failManyfoldExpedition("The route will rearrange for next time.", true);
      activeTab = "map";
      closeMenu();
    });
    const acceptContract = menuEl.querySelector('[data-act="accept-contract"]');
    if (acceptContract) acceptContract.addEventListener("click", () => {
      G.startHeroContract();
      buildMenu();
    });
    menuEl.querySelectorAll("[data-travel-region]").forEach((button) =>
      button.addEventListener("click", () => {
        if (G.travelToWayfinderRegion(button.dataset.travelRegion)) closeMenu();
      }));
    menuEl.querySelectorAll("[data-worldwake-region]").forEach((button) =>
      button.addEventListener("click", () => {
        if (G.travelToWorldwakeRegion(button.dataset.worldwakeRegion)) closeMenu();
      }));
    menuEl.querySelectorAll("[data-travel-landmark]").forEach((button) =>
      button.addEventListener("click", () => {
        if (G.travelToWayfinderLandmark(button.dataset.travelLandmark)) closeMenu();
      }));
    const resume = menuEl.querySelector('[data-act="resume"]');
    if (resume) resume.addEventListener("click", closeMenu);
    const settings = menuEl.querySelector('[data-act="settings"]');
    if (settings) settings.addEventListener("click", () => {
      settingsOpen = !settingsOpen;
      buildMenu();
      if (menuOpen && G.input.hasGamepad) focusControllerDefault();
    });
    const fullscreen = menuEl.querySelector('[data-act="fullscreen"]');
    if (fullscreen) fullscreen.addEventListener("click", enterFullscreen);
    const tutorial = menuEl.querySelector('[data-act="tutorial"]');
    if (tutorial) tutorial.addEventListener("click", () => {
      G.tutorial.replay();
      closeMenu();
      toast("Tutorial hints restarted", 2.4);
    });
    const music = menuEl.querySelector('[data-act="music"]');
    if (music) music.addEventListener("click", () => {
      if (G.sfx && G.sfx.setMusicEnabled) G.sfx.setMusicEnabled(!G.sfx.musicEnabled);
      buildMenu();
    });
    const sound = menuEl.querySelector('[data-act="sound"]');
    if (sound) sound.addEventListener("click", () => {
      if (G.sfx && G.sfx.setSoundEnabled) G.sfx.setSoundEnabled(!G.sfx.soundEnabled);
      buildMenu();
    });
    const bossAssistance = menuEl.querySelector('[data-act="boss-assistance"]');
    if (bossAssistance) bossAssistance.addEventListener("click", () => {
      if (G.setComfortSetting) G.setComfortSetting("bossAssistance", !G.comfortSetting("bossAssistance"));
      buildMenu();
    });
    const easyMode = menuEl.querySelector('[data-act="easy-mode"]');
    if (easyMode) easyMode.addEventListener("click", () => {
      if (G.setComfortSetting) G.setComfortSetting("easyMode", !G.comfortSetting("easyMode"));
      buildMenu();
    });
    const saveSlots = menuEl.querySelector('[data-act="save-slots"]');
    if (saveSlots) saveSlots.addEventListener("click", () => {
      closeMenu();
      G.showSaveSlotScreen(true);
    });
    const reset = menuEl.querySelector('[data-act="reset"]');
    if (reset) reset.addEventListener("click", () => {
      if (confirm(`Delete Slot ${G.activeSaveSlot}? Other adventure slots will be kept.`)) G.resetSave();
    });
    const advancedSettings = menuEl.querySelector('[data-act="advanced-settings"]');
    if (advancedSettings) advancedSettings.addEventListener("click", () => {
      settingsDangerOpen = !settingsDangerOpen;
      buildMenu();
    });
    const atlasNotes = menuEl.querySelector('[data-act="atlas-notes"]');
    if (atlasNotes) atlasNotes.addEventListener("click", () => {
      atlasNotesOpen = !atlasNotesOpen;
      buildMenu();
    });
    if (menuOpen && G.input.hasGamepad && !menuEl.classList.contains("hidden")) {
      const preferred = settingsOpen ? menuEl.querySelector(".settings-panel button")
        : menuEl.querySelector("[data-menu-section].active");
      G.menuController.restore(menuEl, focusMemory, preferred);
    }
  }

  function buildSettingsPanel() {
    const canFullscreen = !runningFullscreen();
    const musicOn = !G.sfx || G.sfx.musicEnabled !== false;
    const soundOn = !G.sfx || G.sfx.soundEnabled !== false;
    const bossAssistance = G.comfortSetting && G.comfortSetting("bossAssistance");
    const easyMode = G.comfortSetting && G.comfortSetting("easyMode");
    return `<section class="settings-panel" aria-label="Settings and help">
      <div class="settings-heading"><div><span class="eyebrow">SETTINGS & HELP</span><h2>Make the journey yours</h2></div></div>
      <div class="settings-grid">
        <button data-act="music"><strong>♫ Music</strong><span>${musicOn ? "ON" : "OFF"}</span></button>
        <button data-act="sound"><strong>◖ Sound effects</strong><span>${soundOn ? "ON" : "OFF"}</span></button>
        <button data-act="hd-pilot"><strong>✦ World detail</strong><span>${G.hdPilot ? "HD · 640×360" : "Original · 320×180"}</span></button>
        <button data-act="boss-assistance" aria-pressed="${!!bossAssistance}"><strong>☀ Guardian Lantern</strong><span>${bossAssistance ? "LIT · gentler guardians, extra retry hearts" : "UNLIT"}</span></button>
        <button data-act="easy-mode" aria-pressed="${!!easyMode}"><strong>♥ Heart Lantern</strong><span>${easyMode ? "LIT · hearts grow back, even in battle" : "UNLIT"}</span></button>
        <button data-act="tutorial"><strong>? Tutorial</strong><span>Show the first lessons again</span></button>
        <button data-act="save-slots"><strong>▤ Adventure slots</strong><span>Slot ${G.activeSaveSlot} · switch or begin again</span></button>
        ${canFullscreen ? `<button data-act="fullscreen"><strong>⛶ Fullscreen</strong><span>Use more of this screen</span></button>` : ""}
      </div>
      <button data-act="advanced-settings" class="advanced-settings-toggle" aria-expanded="${settingsDangerOpen}">${settingsDangerOpen ? "− Hide adventure tools" : "+ Adventure tools"}</button>
      ${settingsDangerOpen ? `<section class="save-data"><p>This permanently erases Slot ${G.activeSaveSlot}. Your other slots are not affected.</p>
        <button data-act="reset" class="danger" title="Erase the current adventure">Delete Slot ${G.activeSaveSlot}</button></section>` : ""}
    </section>`;
  }

  function labSelectedForm(requireUnlocked) {
    if (!labFormId || !G.forms[labFormId] || G.forms[labFormId].invalid ||
      (requireUnlocked && !G.formUnlocked(labFormId))) labFormId = G.state.formId;
    return G.forms[labFormId];
  }

  function previewCanvas(formId, skinId, classes, label, locked, useDye) {
    return `<canvas width="160" height="132" class="form-preview ${classes || ""}"
      data-form-preview="${formId}" data-preview-skin="${skinId || "classic"}"
      ${locked ? `data-preview-locked="true"` : ""} ${useDye ? `data-preview-dye="true"` : ""}
      role="img" aria-label="${escapeHtml(label)}"></canvas>`;
  }

  function buildFormLab() {
    const legendReady = G.legendReadyForms && G.legendReadyForms().length > 0;
    const labels = { roster: "Forms", loadout: "Arts", keepsakes: "Keepsakes", marks: "Marks", legends: `Legends${legendReady ? " ✦" : ""}`, skins: "Looks" };
    let html = `<div class="form-lab-header">
      <div><h2>⚗ Form Lab</h2><p>Choose a shape, mix its arts, and make it your own.</p></div>
      <div class="form-lab-tabs">${Object.entries(labels).map(([id, label]) =>
        `<button data-formlab-view="${id}" data-nav-zone="form-pages" class="${formLabView === id ? "active" : ""}">${label}</button>`).join("")}<button data-menu-route="quests" data-nav-zone="form-pages">Mastery</button></div>
    </div>`;
    if (formLabView === "loadout") return html + buildLoadoutLab();
    if (formLabView === "keepsakes") return html + buildKeepsakeLab();
    if (formLabView === "marks") return html + buildWorldMarkLab();
    if (formLabView === "legends") return html + buildLegendsLab();
    if (formLabView === "skins") return html + buildSkinsLab();
    return html + buildRosterLab();
  }

  function buildKeepsakeLab() {
    const active = G.activeKeepsake();
    const art = {
      heartwood: '<path fill="#384d37" d="M2 5h3v3h6V5h3v8H2z"/><path fill="#a6d66e" d="M1 3h2v3h2V2h2v6h2V2h2v4h2V3h2v7H1z"/><path fill="#d8b06a" d="M3 10h10v2H3z"/><path fill="#527845" d="M3 13h3v2H3zm7 0h3v2h-3z"/>',
      mire: '<path fill="#29366f" d="M5 1h6v2h2v2h2v6h-2v2h-2v2H5v-2H3v-2H1V5h2V3h2z"/><path fill="#41a6f6" d="M5 3h6v2h2v6h-2v2H5v-2H3V5h2z"/><path fill="#73eff7" d="M5 3h6v6H5z"/><path fill="#f4f4f4" d="M5 4h3v2H5z"/>',
      eclipse: '<path fill="#d8b06a" d="M5 1h6v2h2v2h2v6h-2v2h-2v2H5v-2H3v-2H1V5h2V3h2z"/><path fill="#ffcd75" d="M5 3h6v2h2v6h-2v2H5v-2H3V5h2z"/><path fill="#8153c1" d="M8 3h3v2h2v6h-2v2H8z"/><path fill="#1a1c2c" d="M8 5h3v6H8z"/>',
      plume: '<path fill="#263d54" d="M10 1h4v5h-2v3h-2v3H7v2H3v-4h2V7h2V4h3z"/><path fill="#73eff7" d="M11 2h2v3h-2v3H9v3H6V8h2V5h3z"/><path fill="#b9ddf4" d="M11 2h2v2h-2zm-2 3h2v2H9z"/><path fill="#d8b06a" d="M3 13h3v2H3zm3-3h2v3H6zm2-3h1v3H8z"/>',
      lodestone: '<path fill="#493f3b" d="M4 1h8v2h2v2h1v7h-2v2H3v-2H1V5h1V3h2z"/><path fill="#6f665b" d="M4 3h8v2h1v6h-2v2H5v-2H3V5h1z"/><path fill="#94836d" d="M4 3h8v2H4z"/><path fill="#ef7d57" d="M5 6h2V5h2v1h2v4H9v2H7v-2H5z"/><path fill="#ffcd75" d="M7 6h2v4H7z"/><path fill="#fff3c2" d="M7 6h2v1H7z"/>',
      ember: '<path fill="#493f3b" d="M6 0h4v3h3v2h2v8h-2v2H3v-2H1V5h2V3h3z"/><path fill="#be995c" d="M6 1h4v3h2v1H4V4h2z"/><path fill="#8a6538" d="M2 6h12v6H2z"/><path fill="#ef7d57" d="M7 5h2v3h2v4H5V8h2z"/><path fill="#ffcd75" d="M7 8h2v4H7z"/><path fill="#fff3c2" d="M7 10h2v2H7z"/><path fill="#be995c" d="M3 13h10v1H3z"/>',
      clapper: '<path fill="#493f3b" d="M6 0h4v8h2v2h2v4h-2v2H4v-2H2v-4h2V8h2z"/><path fill="#be995c" d="M7 1h2v9H7z"/><path fill="#ffcd75" d="M5 10h6v2h2v2H3v-2h2z"/><path fill="#fff3c2" d="M5 10h2v3H5z"/><path fill="#8a6538" d="M4 14h8v1H4z"/>',
      spindle: '<path fill="#3b2f73" d="M7 0h2v3h3v2h2v6h-2v2H9v3H7v-3H4v-2H2V5h2V3h3z"/><path fill="#9e7b52" d="M7 1h2v14H7z"/><path fill="#d9a7ff" d="M5 4h6v2h2v4h-2v2H5v-2H3V6h2z"/><path fill="#f4f4f4" d="M5 4h6v2H5zm-2 3h10v2H3zm2 3h6v2H5z"/>',
      plumbline: '<path fill="#493f3b" d="M6 0h4v7h2v2h2v4h-2v2H4v-2H2V9h2V7h2z"/><path fill="#e9dbaa" d="M7 1h2v7H7z"/><path fill="#9e7b52" d="M5 8h6v2h2v2h-2v2H5v-2H3v-2h2z"/><path fill="#d8b06a" d="M6 8h4v3H6z"/><path fill="#e9dbaa" d="M6 9h2v2H6z"/><path fill="#755745" d="M5 12h6v2H5z"/>',
    };
    const owned = G.KEEPSAKES.filter(k => G.state.items.includes(k.item));
    if (!G.KEEPSAKES.some(k => k.id === labKeepsakeId)) labKeepsakeId = active?.id || owned[0]?.id || G.KEEPSAKES[0].id;
    const inspected = G.KEEPSAKES.find(k => k.id === labKeepsakeId);
    const earned = G.state.items.includes(inspected.item), carried = active?.id === inspected.id;
    const glyph = (k, size) => `<svg width="${size}" height="${size}" viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true">${art[k.id]}</svg>`;
    const form = G.playerForm();
    const preview = G.getLoadout(form.id).map((id, slot) => {
      const ab = G.abilities[id]; if (!ab) return '';
      const nextMana = G.abilityManaCost(ab, inspected.id), nowMana = G.abilityManaCost(ab);
      const nextRecovery = Math.round(G.abilityCooldown(ab, inspected.id) * 100) / 100, nowRecovery = recoverySeconds(ab);
      return `<li><strong>${['A','B','C'][slot]} · ${escapeHtml(ab.name)}</strong><span>${nextMana} mana${nextMana !== nowMana ? ` · ${nowMana} now` : ''} · ${nextRecovery}s recovery${nextRecovery !== nowRecovery ? ` · ${nowRecovery}s now` : ''}</span></li>`;
    }).join('');
    return `<section class="mark-bench keepsake-bench">
      <div class="keepsake-carried"><strong>${active ? `Carried · ${escapeHtml(active.name)}` : 'Empty gift pocket'}</strong>
        ${active ? '<button class="mark-set-aside" data-keepsake="" data-nav-id="keepsake-set-aside">Set aside</button>' : ''}</div>
      <div class="keepsake-workbench"><article class="mark-stone keepsake-inspector ${carried ? 'carried' : earned ? 'awake' : 'sleeping'}" style="--mark-ink:${inspected.color}">
        <div class="mark-stone-head"><span class="mark-glyph">${glyph(inspected,48)}</span><div><small>${escapeHtml(inspected.region)} · ${earned ? 'On your bench' : 'With its guardian'}</small><h3>${escapeHtml(inspected.name)}</h3></div></div>
        <p class="mark-effect">GIFT · ${escapeHtml(inspected.gain)}</p><p class="mark-practice">PRICE · ${escapeHtml(inspected.price)}</p>
        <button data-keepsake="${inspected.id}" data-nav-id="keepsake-carry" ${earned && !carried ? '' : 'disabled'} aria-pressed="${carried}">${carried ? '✦ Carried' : earned ? 'Carry this keepsake' : 'Still with its guardian'}</button>
        <div class="keepsake-arts-preview"><h4>IF CARRIED · YOUR ${escapeHtml(form.name.toUpperCase())} ARTS</h4><ul>${preview}</ul></div>
        <p class="mark-note">${escapeHtml(earned ? inspected.note : `Face the ${inspected.guardian} in ${inspected.region} to recover this keepsake.`)}</p>
      </article><section class="keepsake-rack"><div class="keepsake-rack-heading"><span class="eyebrow">THE GUARDIANS' KEEPSAKES</span><h3>Weigh a different gift</h3><p>${owned.length}/${G.KEEPSAKES.length} recovered.</p></div>
        <div class="keepsake-pouches" role="group" aria-label="Inspect guardian keepsakes">${G.KEEPSAKES.map(k => {
          const owns = G.state.items.includes(k.item), isCarried = active?.id === k.id;
          return `<button class="keepsake-pouch ${owns ? 'awake' : 'sleeping'} ${labKeepsakeId === k.id ? 'inspecting' : ''}" style="--mark-ink:${k.color}" data-keepsake-select="${k.id}" data-nav-id="keepsake-inspect-${k.id}" aria-pressed="${labKeepsakeId === k.id}" aria-label="Inspect ${escapeHtml(k.name)}${isCarried ? ' · carried' : owns ? ' · recovered' : ' · with its guardian'}">${glyph(k,32)}<strong>${escapeHtml(k.name)}</strong><small>${isCarried ? '✦ Carried' : owns ? 'Recovered' : 'With guardian'}</small></button>`;
        }).join('')}</div></section></div>
      <p class="keepsake-bench-note">Carry one gift and its price with any form, alongside a World Mark.</p></section>`;
  }

  function buildWorldMarkLab() {
    const active = G.activeWorldMarkDiscipline();
    const owned = G.ensureWorldwake().marks;
    const practiced = G.ensureWorldwake().markPractices;
    const following = G.followedWorldMarkPractice();
    const favorDone = G.ensureWorldwake().favorsDone.includes("roadLessons");
    const regions = Object.values(G.WORLDWAKE_MARKS);
    return `<section class="mark-bench">
      <div class="mark-bench-intro"><span class="eyebrow">SIX PROMISES · ONE CARRIED LESSON</span>
        <h2>The Worldbearers' Marks</h2>
        <p>Each awakened guardian lends one way of fighting. Carry a Mark to shape every form's arts; choose a different one whenever your build changes. Land its kind of hit in its home region to write a caravan field note.</p>
        <strong>${active ? `${active.icon} ${escapeHtml(active.name)} carried · ${escapeHtml(active.effect)}` : `${owned.length}/6 awakened · No Mark carried`}</strong>
        <p>Road Lessons · ${favorDone ? "Complete" : `${Math.min(3, practiced.length)}/3 field notes · 2 stars for three different roads`}</p></div>
      <div class="mark-bench-grid">${G.WORLD_MARK_DISCIPLINES.map((mark) => {
        const earned = owned.includes(mark.id), selected = active && active.id === mark.id;
        const source = regions.find((entry) => entry.id === mark.id);
        const regionName = G.maps[source.region]?.name || source.region;
        return `<article class="mark-stone ${selected ? "carried" : earned ? "awake" : "sleeping"}" style="--mark-ink:${mark.color}">
          <div class="mark-stone-head"><span class="mark-glyph" aria-hidden="true">${mark.icon}</span><div><small>${escapeHtml(regionName)} · ${escapeHtml(mark.style)}</small><h3>${escapeHtml(mark.name)}</h3></div></div>
          <p class="mark-effect">${earned ? escapeHtml(mark.effect) : `Awaken the ${escapeHtml(regionName)} guardian to learn this discipline.`}</p>
          <p class="mark-note">${earned ? escapeHtml(mark.note) : "A promise still asleep."}</p>
          ${earned ? `<p class="mark-practice">${practiced.includes(mark.id) ? "✦ Field note written" : `Field note · land a ${escapeHtml(mark.style.toLowerCase().replace(" + ", " or "))} hit in ${escapeHtml(regionName)} while carrying this Mark`}</p>` : ""}
          <button data-world-mark="${mark.id}" ${earned && !selected ? "" : "disabled"} aria-pressed="${!!selected}">${selected ? "✦ Carried" : earned ? "Carry this Mark" : "Sleeping"}</button>
          ${earned && !practiced.includes(mark.id) && !favorDone ? `<button data-mark-practice="${following?.id === mark.id ? "" : mark.id}">${following?.id === mark.id ? "Stop tracing this road" : "Carry and trace its road"}</button>` : ""}
        </article>`;
      }).join("")}</div>
      ${active ? `<button class="mark-set-aside" data-world-mark="">Set the Mark aside</button>` : ""}
    </section>`;
  }

  function buildLegendsLab() {
    const form = labSelectedForm(true);
    const def = G.LEGEND_DEFS[form.id];
    const rank = G.legendRank(form.id);
    const objective = G.legendObjective(form.id);
    const ready = G.legendAvailable(form.id);
    const echo = ready ? G.legendEchoFor(form.id) : null;
    const active = G.state.legends.active && G.state.legends.active.formId === form.id ? G.state.legends.active : null;
    const percent = Math.min(100, Math.round(100 * objective.value / Math.max(1, objective.goal)));
    const chosen = G.state.legends.facets[form.id] || "original";
    const technique = G.abilities[def.techniqueId];
    const ultimateControl = G.input.hasGamepad ? "Press LT + RT" : G.input.isTouch ? "Tap ✦" : "Press R";
    const stages = G.LEGEND_PATHS[form.id];
    const rewards = [["NATURE", def.facet.name], ["SECRET ART", def.techniqueName], ["LEGEND ARM", def.armName]];
    return `<div class="lab-form-switcher">${G.unlockedForms().map((id) =>
      `<button data-form-select="${id}" class="${id === form.id ? "active" : ""} ${G.legendReady(id) ? "legend-ready" : ""}" aria-label="${escapeHtml(G.forms[id].name)}${G.legendReady(id) ? ", Legend ready" : ""}">${G.forms[id].icon}<span>${escapeHtml(G.forms[id].name)}</span>${G.legendReady(id) ? `<i aria-hidden="true">✦</i>` : ""}</button>`).join("")}</div>
      <section class="legend-hero" style="--legend:${def.color}">
        <div>${previewCanvas(form.id, G.selectedFormSkin(form.id)?.id || "classic", "loadout-preview", form.name, false, !G.selectedFormSkin(form.id))}</div>
        <div><span class="eyebrow">${escapeHtml(def.survivalText)}</span><h2>${form.icon} ${escapeHtml(form.name)} Legend</h2>
          <p>A mastered form still has secrets. Follow its legend to awaken a hidden nature, a forbidden technique, and the arm that remembers its name.</p>
          <div class="legend-objective ${active || echo && echo.reward ? "ready" : ""}"><strong>${escapeHtml(objective.label)}</strong><span>${Math.floor(Math.min(objective.value, objective.goal))}/${objective.goal}</span><i><b style="width:${percent}%"></b></i></div>
        </div>
        <div class="legend-meter"><strong>${Math.floor(G.legendCharge(form.id))}%</strong><span>LEGEND</span></div>
      </section>
      <div class="legend-track" style="--legend:${def.color}">${stages.map((stage, index) => {
        const need = index + 1, known = rank >= need || need === rank + 1;
        return `<article class="${rank >= need ? "earned" : need === rank + 1 ? active || echo && echo.reward ? "next ready" : "next" : "locked"}">
          <span>LEGEND ${["I", "II", "III"][index]} · ${rewards[index][0]}</span><h3>${known ? escapeHtml(rewards[index][1]) : "Unrevealed"}</h3>
          <p>${known ? escapeHtml(stage.name) : "Its place remains hidden."}</p>${rank >= need ? `<strong class="legend-earned">✓ AWAKENED</strong>` : need === rank + 1 && G.formLevel(form.id) >= 5 ? `<strong class="legend-site-name">✦ ${escapeHtml(G.maps[stage.mapId]?.name || stage.mapId)}</strong>` : ""}</article>`;
      }).join("")}</div>
      ${echo ? `<section class="legend-quest-callout" style="--legend:${def.color}"><span class="legend-quest-icon">${echo.reward ? "✦" : form.icon}</span><div><small>${echo.reward ? "RELIC WAITING" : active ? "TRIAL UNDERWAY" : `LEGEND ${["I","II","III"][echo.rank - 1]} SIDE QUEST`}</small>
        <h2>${escapeHtml(echo.name)}</h2><p>${escapeHtml(echo.clue)}</p><strong>${escapeHtml(echo.reward ? "Return and awaken what remains." : active ? `${echo.objective} ${echo.rule}` : `${G.maps[echo.mapId]?.name || echo.mapId} · ${echo.objective}`)}</strong></div>
        <button data-legend-guide="${form.id}">Track this Echo</button></section>` : ""}
      ${rank >= 1 ? `<section class="facet-picker"><div><span class="eyebrow">ACTIVE NATURE</span><h2>Choose what stirs within ${escapeHtml(form.name)}</h2></div>
        <button data-legend-facet="original" class="${chosen === "original" ? "active" : ""}"><strong>◆ ${escapeHtml(form.passive.name)}</strong><span>${escapeHtml(form.passive.description)}</span></button>
        <button data-legend-facet="legend" class="${chosen === "legend" ? "active" : ""}"><strong>✦ ${escapeHtml(def.facet.name)}</strong><span>${escapeHtml(def.facet.description)}</span></button></section>` : ""}
      ${rank >= 2 ? `<section class="legend-reward"><span>${technique.icon}</span><div><small>SECRET ART AWAKENED</small><h2>${escapeHtml(technique.name)}</h2><p>${escapeHtml(G.passives.styleLabel(technique.style))} · ${manaCost(technique)} mana · ${recoverySeconds(technique)}s recovery</p></div><button data-formlab-view="loadout">Carry this art</button></section>` : ""}
      ${rank >= 3 ? `<section class="legend-reward ultimate"><span>✦</span><div><small>LEGEND ARM AWAKENED</small><h2>${escapeHtml(def.armName)}</h2><p>${escapeHtml(def.ultimateName)} · Fill the Legend meter in battle. ${ultimateControl} when it shines.</p></div></section>` : ""}`;
  }

  function buildFormPathCard(id) {
    const form = G.forms[id];
    const unlocked = G.formUnlocked(id);
    const ready = !unlocked && G.formReady(id);
    const waiting = ready && G.formDiscoveryAllowed && !G.formDiscoveryAllowed();
    const returning = G.formReturnPromise?.();
    const current = id === G.state.formId;
    const selected = labFormId === id;
    const progress = G.formPathProgress(id);
    const steps = G.formUnlockSteps(id);
    const next = steps.find((step) => !step.met);
    const status = current ? "CURRENT" : waiting ? returning ? "AFTER GOOD NEWS" : "AFTER YOUR OUTING" : ready ? "ECHO READY" : unlocked ? `LEVEL ${G.formLevel(id)}` : `${progress.done}/${progress.total} STEPS`;
    const percent = progress.total ? Math.round(progress.done / progress.total * 100) : 0;
    const action = current ? "This is the shape you wear now."
      : waiting ? returning ? `Bring ${returning.name} the good news. This path stays earned.` : "Enjoy your newest shape first. This path stays earned."
      : ready ? "The path is complete. Find its echo."
      : unlocked ? `Awakened · mastery level ${G.formLevel(id)}`
      : next ? `${next.label} · ${next.detail}` : "Its path has not yet been revealed.";
    const gates = steps.map((step) => `<span class="${step.met ? "met" : "pending"}" title="${escapeHtml(`${step.label}: ${step.detail}`)}">${step.met ? "✓" : step.icon}</span>`).join("");
    return `<button class="form-path-card ${selected ? "selected" : ""} ${current ? "current" : ""} ${ready ? "ready" : ""} ${unlocked ? "unlocked" : "locked"}"
      data-form-select="${id}" aria-label="${escapeHtml(`${form.name}, ${status}. ${action}`)}">
      <span class="form-path-card-art">${previewCanvas(id, unlocked ? G.selectedFormSkin(id)?.id : "classic", "path-card-preview", form.name, !unlocked, unlocked && !G.selectedFormSkin(id))}</span>
      <span class="form-path-card-copy"><span class="form-path-card-top"><strong>${escapeHtml(form.name)}</strong><em>${status}</em></span>
        <span class="form-path-progress" aria-hidden="true"><i style="width:${percent}%"></i></span>
        <small>${escapeHtml(action)}</small></span>
      ${gates ? `<span class="form-path-card-gates">${gates}</span>` : ""}
      <span class="form-path-card-arrow" aria-hidden="true">›</span>
    </button>`;
  }

  function buildFormRoadmap() {
    const chapters = G.FORM_PATH_CHAPTERS.map((chapter) => {
      const done = chapter.forms.filter((id) => G.formUnlocked(id)).length;
      const active = chapter.forms.includes(labFormId);
      return `<section class="form-path-chapter ${active ? "active" : ""}">
        <div class="form-path-chapter-heading"><span class="form-path-chapter-number">${chapter.number}</span><div><h3>${escapeHtml(chapter.title)}</h3><p>${escapeHtml(chapter.note)}</p></div>
          <strong>${done}/${chapter.forms.length}</strong></div>
        <div class="form-path-card-grid">${chapter.forms.map(buildFormPathCard).join("")}</div>
      </section>`;
    }).join("");
    const total = G.formOrder.filter((id) => G.formUnlocked(id)).length;
    return `<section class="form-path-shell" data-form-path-map>
      <div class="form-path-heading"><div><span class="eyebrow">AWAKENING JOURNEY</span><h2>Every shape leaves a trail</h2></div>
        <div class="form-path-total"><strong>${total}/${G.formOrder.length}</strong><span>FORMS AWAKENED</span></div></div>
      <div class="form-path-scroll">${chapters}</div>
    </section>`;
  }

  function buildUnlockRoute(form) {
    const steps = G.formUnlockSteps(form.id);
    if (!steps.length) return "";
    const progress = G.formPathProgress(form.id);
    const next = steps.find((step) => !step.met);
    return `<section class="form-route-card">
      <div class="form-route-title"><span>AWAKENING ROUTE</span><strong>${progress.done}/${progress.total} COMPLETE</strong></div>
      <p>${escapeHtml(form.unlock.hint || "Complete this form's path")}</p>
      <div class="form-route-steps">${steps.map((step) => `<div class="form-route-step ${step.met ? "met" : "pending"}">
        <span class="route-step-icon">${step.met ? "✓" : step.icon}</span><span><strong>${escapeHtml(step.label)}</strong><small>${escapeHtml(step.detail)}</small></span>
      </div>`).join("")}</div>
      ${next ? `<div class="form-route-next"><span>NEXT</span><strong>${escapeHtml(next.label)}</strong><small>${escapeHtml(next.detail)}</small></div>` : ""}
    </section>`;
  }

  function buildRosterTile(id) {
    const form = G.forms[id];
    const unlocked = G.formUnlocked(id);
    const ready = !unlocked && G.formReady(id);
    const waiting = ready && G.formDiscoveryAllowed && !G.formDiscoveryAllowed();
    const current = id === G.state.formId;
    const selected = id === labFormId;
    const progress = G.formPathProgress(id);
    const status = current ? "Current" : waiting ? "Path complete" : ready ? "Echo ready" : unlocked ? `Lv ${G.formLevel(id)}` : `${progress.done}/${progress.total}`;
    return `<button class="form-portrait-tile ${selected ? "selected" : ""} ${current ? "current" : ""} ${ready ? "ready" : ""} ${unlocked ? "unlocked" : "locked"}"
      data-form-select="${id}" aria-label="${escapeHtml(`${form.name}, ${status}`)}">
      ${previewCanvas(id, unlocked ? G.selectedFormSkin(id)?.id : "classic", "tile-preview", form.name, !unlocked, unlocked && !G.selectedFormSkin(id))}
      <strong class="portrait-name">${unlocked || ready ? escapeHtml(form.name) : "Unknown form"}</strong>
      <span class="portrait-status">${status}</span></button>`;
  }

  function buildRosterLab() {
    const selected = labSelectedForm(false);
    const selectedPassive = G.legendPassiveFor ? G.legendPassiveFor(selected) : selected.passive;
    const unlocked = G.formUnlocked(selected.id);
    const ready = !unlocked && G.formReady(selected.id);
    const waiting = ready && G.formDiscoveryAllowed && !G.formDiscoveryAllowed();
    const returning = G.formReturnPromise?.();
    const echo = ready && G.formEchoFor ? G.formEchoFor(selected.id) : null;
    const echoMap = echo && G.maps[echo.mapId];
    const current = selected.id === G.state.formId;
    const completed = (selected.quests || []).filter((quest) => G.questsDone.includes(quest.id)).length;
    const skin = unlocked && G.selectedFormSkin(selected.id);
    const inspector = `<section class="form-stage ${unlocked ? "" : "locked"}">
        <div class="form-stage-art">${previewCanvas(selected.id, skin ? skin.id : "classic", "hero-preview", selected.name, !unlocked, !skin)}</div>
        <div class="form-stage-copy">
          <div class="eyebrow">${current ? "CURRENT FORM" : waiting ? returning ? "PATH COMPLETE · AFTER THE GOOD NEWS" : "PATH COMPLETE · AFTER YOUR OUTING" : echo ? "FORM ECHO WAITING" : ready ? "CHALLENGE COMPLETE" : unlocked ? `FORM LEVEL ${G.formLevel(selected.id)}` : "UNDISCOVERED FORM"}</div>
          <h2>${selected.icon} ${escapeHtml(selected.name)}</h2>
          <p class="lab-tagline">${escapeHtml(selected.tagline)}</p>
          ${unlocked ? `<div class="lab-stat-row"><span>❤️ ${selected.hearts}</span><span>👟 ${selected.speed}</span>${dmgChip(G.abilities[selected.basic]?.type || "blunt")}</div>
            <div class="survival-rule">${escapeHtml((G.FORM_SURVIVAL[selected.id] || {}).text || "BALANCED · mixed range and exposure")}</div>
            <div class="passive-rule"><strong>◆ ${escapeHtml(selectedPassive.name)}</strong><span>${escapeHtml(selectedPassive.description)}</span></div>
            <div class="mastery-track"><span>MASTERY</span><span class="mastery-pips">${selected.quests.map((quest) => `<i class="${G.questsDone.includes(quest.id) ? "done" : ""}"></i>`).join("")}</span><span>${completed}/${selected.quests.length}</span></div>
            <div class="lab-actions"><button data-become="${selected.id}" ${current ? "disabled" : ""}>${current ? "Current form" : `Become ${escapeHtml(selected.name)}`}</button>
            <button data-formlab-view="loadout">Mix arts</button><button data-formlab-view="skins">Choose a look</button></div>`
          : `${buildUnlockRoute(selected)}${waiting ? G.activeFormOuting() ? `<div class="unlock-panel">Enjoy ${escapeHtml(G.forms[G.activeFormOuting().formId].name)} on the road first. Learn two lessons in that body, try two of its own arts, and explore two separate clearings. This completed path will wait for you.</div>` : `<div class="unlock-panel">You've helped ${escapeHtml(returning.name)}! Bring back the good news before your next discovery. This completed path will wait for you. You can also set the promise aside in Journey.</div>` : ready ? echo
            ? `<div class="unlock-panel">✦ ${escapeHtml(selected.name)} is waiting ${echo.mapId === G.state.mapId ? "nearby" : "in " + escapeHtml(echoMap ? echoMap.name : echo.mapId)}. Meet it in the world to unlock it.</div>
              <button data-form-echo-guide="${selected.id}">Guide me to the echo</button>`
            : `<div class="unlock-panel">The lesson is complete. Win a battle and watch what remains.</div>` : ""}`}
        </div>
      </section>`;
    const total = G.formOrder.filter((id) => G.formUnlocked(id)).length;
    const switcher = `<div class="roster-view-switcher" aria-label="Forms view">
      <button data-roster-view="roster" data-nav-zone="roster-views" class="${formRosterView === "roster" ? "active" : ""}">▦ Roster</button>
      <button data-roster-view="path" data-nav-zone="roster-views" class="${formRosterView === "path" ? "active" : ""}">⌁ Awakening Path</button></div>`;
    if (formRosterView === "path") return `${switcher}${buildFormRoadmap()}`;
    return `${switcher}<div class="console-roster-workbench">
      <section class="roster-library"><div class="roster-library-heading"><div><span class="eyebrow">YOUR FORMS</span><h2>Choose a shape</h2></div>
        <strong>${total}/${G.formOrder.length}</strong></div>
        <div class="form-roster-grid">${G.formOrder.filter((id) => G.forms[id] && !G.forms[id].invalid).map(buildRosterTile).join("")}</div></section>
      ${inspector}</div>`;
  }

  function buildLoadoutLab() {
    const form = labSelectedForm(true);
    const activePassive = G.legendPassiveFor ? G.legendPassiveFor(form) : form.passive;
    const lo = G.getLoadout(form.id);
    const defaults = G.defaultLoadout(form.id);
    const usingDefaults = defaults.every((abilityId, slot) => lo[slot] === abilityId);
    const slots = [0, 1, 2].filter((slot) => slot === 0 || slot <= form.slots);
    if (!slots.includes(labSlot) || labSlot === 0) labSlot = Math.min(1, form.slots);
    const damageFilters = [["all", "Any"], ["sharp", "Sharp"], ["blunt", "Blunt"], ["light", "Light"], ["dark", "Dark"]];
    const styleFilters = [["all", "Any"], ["melee", "Melee"], ["projectile", "Ranged"], ["dash", "Dash"], ["area", "Area"], ["chain", "Chain"]];
    const all = G.availableAbilities();
    const filtered = all.filter((id) => G.knownArtMatchesFilters(G.abilities[id], labDamageFilter, labStyleFilter) &&
      (!labBoostedOnly || !!(G.passives && G.passives.formMatches(form, G.abilities[id]))));
    if (!labAbilityId || !filtered.includes(labAbilityId)) labAbilityId = lo[labSlot] && filtered.includes(lo[labSlot]) ? lo[labSlot] : filtered[0];
    const selected = G.abilities[labNativeArt ? form.basic : labAbilityId];
    const source = selected && G.forms[selected.nativeForm];
    const synergy = selected && G.passives ? G.passives.synergyText(form, selected) : "";
    const skin = G.selectedFormSkin(form.id);
    return `<div class="lab-form-switcher">${G.unlockedForms().map((id) =>
        `<button data-form-select="${id}" class="${id === form.id ? "active" : ""}">${G.forms[id].icon}<span>${escapeHtml(G.forms[id].name)}</span></button>`).join("")}</div>
      <div class="loadout-workbench">
        <section class="loadout-form-panel">
          <div class="eyebrow">MIXING FOR</div><h2>${form.icon} ${escapeHtml(form.name)}</h2>
          ${previewCanvas(form.id, skin ? skin.id : "classic", "loadout-preview", form.name, false, !skin)}
          <div class="passive-rule"><strong>◆ ${escapeHtml(activePassive.name)}</strong><span>${escapeHtml(activePassive.description)}</span></div>
          <button class="restore-loadout" data-act="restore-default-loadout" ${usingDefaults ? "disabled" : ""}>
            <strong>↺ ${usingDefaults ? "Native arts ready" : "Restore native arts"}</strong>
            <span>${usingDefaults ? "This form carries its own arts." : "Return this form's own B and C arts."}</span>
          </button>
        </section>
        <section class="loadout-slots" aria-label="Ability slots">${slots.map((slot) => {
          const ability = G.abilities[lo[slot]];
          const match = ability && G.passives && G.passives.formMatches(form, ability);
          return `<button class="ability-slot ${slot===(labNativeArt?0:labSlot)?"selected":""} ${slot === 0 ? "fixed" : ""}" ${slot === 0 ? 'data-native-art data-nav-id="native-art"' : `data-loadout-slot="${slot}"`}>
            <span class="slot-letter">${["A", "B", "C"][slot]}</span><span class="slot-icon">${ability?.icon || "＋"}</span>
            <span class="slot-copy"><strong>${escapeHtml(ability?.name || "Empty")}</strong><small>${slot === 0 ? "NATIVE ART · INSPECT" : match ? "★ NATURE AWAKENED" : "MIXED ART"}</small></span>
          </button>`;
        }).join("")}</section>
      </div>
      <section class="ability-tray">
        ${buildMixRecipeCards(form.id)}
        <div class="tray-heading"><div><span class="eyebrow">KNOWN ARTS</span><h2>Choose an art for ${["A", "B", "C"][labSlot]}</h2></div>
          <span class="ability-result-count">${filtered.length} of ${all.length} arts</span></div>
        <div class="ability-filter-panel" role="group" aria-label="Known Arts filters">
          <div class="ability-filter-row" role="group" aria-label="Damage type"><strong>Damage</strong><div class="ability-filters">${damageFilters.map(([id, label]) =>
            `<button data-ability-damage="${id}" class="${labDamageFilter === id ? "active" : ""}" aria-pressed="${labDamageFilter === id}">${label}</button>`).join("")}</div></div>
          <div class="ability-filter-row" role="group" aria-label="Attack type"><strong>Attack</strong><div class="ability-filters">${styleFilters.map(([id, label]) =>
            `<button data-ability-style="${id}" class="${labStyleFilter === id ? "active" : ""}" aria-pressed="${labStyleFilter === id}">${label}</button>`).join("")}</div></div>
          <button class="ability-boost-filter ${labBoostedOnly ? "active" : ""}" data-ability-boosted aria-pressed="${labBoostedOnly}">★ ${escapeHtml(activePassive.name)} arts only</button>
        </div>
        <div class="ability-card-grid">${filtered.map((id) => {
          const ability = G.abilities[id];
          const origin = G.forms[ability.nativeForm];
          const match = G.passives && G.passives.formMatches(form, ability);
          return `<button data-ability-select="${id}" class="ability-card ${id === labAbilityId ? "selected" : ""} ${match ? "boosted" : ""}">
            <span class="ability-card-icon">${ability.icon}</span><strong>${escapeHtml(ability.name)}</strong>
            <span>${dmgChip(ability.type)} <small>${escapeHtml(G.passives ? G.passives.styleLabel(ability.style) : ability.style)}</small></span>
            <small>${origin ? `${origin.icon} ${escapeHtml(origin.name)}` : "Found art"}${match ? " · ★" : ""}</small>
          </button>`;
        }).join("")}</div>
        ${selected ? `<div class="ability-inspector">
          <div class="ability-inspector-icon">${selected.icon}</div><div><span class="eyebrow">${source ? `${source.icon} ${escapeHtml(source.name)} ART` : "FOUND ART"}</span>
          <h2>${escapeHtml(selected.name)}</h2><p>${dmgChip(selected.type)} · ${escapeHtml(G.passives ? G.passives.styleLabel(selected.style) : selected.style)}${selected.mana ? ` · ${manaCost(selected)} mana` : " · no mana"} · ${recoverySeconds(selected)}s recovery</p>
          ${keepsakeArtNote(selected)?`<p>${escapeHtml(keepsakeArtNote(selected))}</p>`:""}
          ${selected.description?`<p class="ability-description">${escapeHtml(selected.description)}</p>`:""}
          <div class="synergy-callout ${synergy ? "good" : ""}">${synergy ? `★ ${escapeHtml(synergy)}` : `A flexible off-style choice. ${escapeHtml(activePassive.name)} will not modify it.`}</div></div>
          <button data-act="equip-ability" ${!(G.systemIntroduced?.("mix")!==false)||labNativeArt||lo[labSlot] === selected.id ? "disabled" : ""}>${labNativeArt?"Native A · stays with this form":lo[labSlot] === selected.id ? `In slot ${["A", "B", "C"][labSlot]}` : `Equip to ${["A", "B", "C"][labSlot]}`}</button>
        </div>` : `<div class="empty-tray"><strong>No arts found</strong><span>Try another damage or attack combination.</span></div>`}
      </section>`;
  }

  function buildSkinsLab() {
    const form = labSelectedForm(true);
    const signature = G.skinForForm(form.id);
    const owned = signature && G.skinUnlocked(signature.id);
    const equipped = G.selectedFormSkin(form.id);
    if (labSkinId !== "classic" && (!signature || labSkinId !== signature.id)) labSkinId = equipped?.id || "classic";
    const previewSkin = labSkinId === signature?.id ? signature : null;
    const dyes = G.ensureCostumes();
    return `<div class="lab-form-switcher">${G.unlockedForms().map((id) =>
        `<button data-form-select="${id}" class="${id === form.id ? "active" : ""}">${G.forms[id].icon}<span>${escapeHtml(G.forms[id].name)}</span></button>`).join("")}</div>
      <section class="skin-stage">
        <div class="skin-spotlight">${previewCanvas(form.id, previewSkin?.id || "classic", "skin-hero-preview", previewSkin?.name || `${form.name} Classic`, false, !previewSkin)}
          <span>A NEW LOOK · THE SAME FORM WITHIN</span></div>
        <div class="skin-stage-copy"><span class="eyebrow">${previewSkin ? "SIGNATURE LOOK" : dyes.selected === "classic" ? "CLASSIC LOOK" : "CLASSIC LOOK + DYE"}</span>
          <h2>${previewSkin ? `${previewSkin.icon} ${escapeHtml(previewSkin.name)}` : `✨ ${escapeHtml(form.name)} Classic`}</h2>
          <p>${previewSkin ? escapeHtml(previewSkin.tagline) : `The original ${escapeHtml(form.name)} silhouette${dyes.selected === "classic" ? " and colors." : ` wearing the ${escapeHtml(G.costumeById(dyes.selected).name)} dye.`}`}</p>
          ${previewSkin && !owned ? `<div class="unlock-panel">🔒 Reach ${escapeHtml(form.name)} level ${previewSkin.unlockLevel}. Current level: ${G.formLevel(form.id)}.</div>` : ""}
          <button data-act="equip-skin" ${previewSkin && !owned || (previewSkin ? equipped?.id === previewSkin.id : !equipped) ? "disabled" : ""}>${previewSkin && !owned ? "Mastery required" : previewSkin ? equipped?.id === previewSkin.id ? "Signature worn" : "Wear signature" : !equipped ? "Classic worn" : "Wear classic"}</button>
        </div>
      </section>
      <div class="skin-tile-grid">
        <button data-skin-preview="classic" class="skin-tile ${labSkinId === "classic" ? "selected" : ""} ${!equipped ? "equipped" : ""}">
          ${previewCanvas(form.id, "classic", "skin-tile-preview", `${form.name} Classic`, false, true)}<strong>✨ Classic</strong><small>${dyes.selected === "classic" ? "Original colors" : G.costumeById(dyes.selected).name + " dye"}</small></button>
        <button data-skin-preview="${signature.id}" class="skin-tile ${labSkinId === signature.id ? "selected" : ""} ${equipped?.id === signature.id ? "equipped" : ""} ${owned ? "" : "locked"}">
          ${previewCanvas(form.id, signature.id, "skin-tile-preview", signature.name, !owned, false)}<strong>${signature.icon} ${escapeHtml(signature.name)}</strong><small>${owned ? equipped?.id === signature.id ? "WORN" : "Signature look" : `🔒 Level ${signature.unlockLevel}`}</small></button>
      </div>
      <section class="dye-drawer" aria-label="Classic dyes"><header><div><strong>🎨 Classic dyes</strong><p>Recolor every classic form. Signature looks keep their own palette.</p></div><span>${escapeHtml(G.costumeById(dyes.selected).name)}</span></header>
        <div class="dye-grid" data-nav-scroll>${G.COSTUMES.map((costume) => {
          const unlocked = dyes.unlocked.includes(costume.id);
          const wearing = dyes.selected === costume.id;
          return `<button data-costume="${costume.id}" data-nav-zone="dyes" class="dye-tile ${wearing ? "selected" : ""}" ${unlocked ? "" : "disabled"}>
            <span>${costume.swatches.map((color) => `<i style="background:${color}"></i>`).join("")}</span><strong>${costume.icon} ${escapeHtml(costume.name)}</strong><small>${unlocked ? wearing ? "SELECTED" : "Apply dye" : `🔒 ${escapeHtml(costume.hint)}`}</small></button>`;
        }).join("")}</div>
      </section>`;
  }

  function drawFormPreviews(force) {
    const now = Date.now();
    if (!force && now - lastFormPreviewDraw < 160) return;
    lastFormPreviewDraw = now;
    const frame = Math.floor(now / 360) % 2;
    menuEl.querySelectorAll("canvas[data-form-preview]").forEach((canvas) => {
      const form = G.forms[canvas.dataset.formPreview];
      if (!form) return;
      let sprite = G.formPreviewSprite(form.id, canvas.dataset.previewSkin);
      if (canvas.dataset.previewDye === "true" && canvas.dataset.previewSkin === "classic") sprite = G.costumedSprite(form.sprite);
      const rect = canvas.getBoundingClientRect ? canvas.getBoundingClientRect() : null;
      const cssW = Math.max(1, Math.round(rect && rect.width ? rect.width : canvas.width));
      const cssH = Math.max(1, Math.round(rect && rect.height ? rect.height : canvas.height));
      const previewDensity = G.hdPilot ? 2 : 1;
      const backingW = cssW * previewDensity, backingH = cssH * previewDensity;
      if (canvas.width !== backingW) canvas.width = backingW;
      if (canvas.height !== backingH) canvas.height = backingH;
      const c = canvas.getContext("2d");
      c.imageSmoothingEnabled = false;
      const w = canvas.width, h = canvas.height;
      const skin = canvas.dataset.previewSkin !== "classic" && G.skinById(canvas.dataset.previewSkin);
      const accent = skin ? skin.colors[3] : (form.sprite.palette.a || form.sprite.palette.w || "#73eff7");
      const gradient = c.createLinearGradient(0, 0, 0, h);
      gradient.addColorStop(0, "#20263b"); gradient.addColorStop(1, "#111522");
      c.fillStyle = gradient; c.fillRect(0, 0, w, h);
      c.globalAlpha = 0.12; c.fillStyle = accent; c.beginPath(); c.arc(w / 2, h * 0.54, w * 0.34, 0, Math.PI * 2); c.fill();
      c.globalAlpha = 0.32; c.fillStyle = accent; c.fillRect(w * 0.23, h - 20, w * 0.54, 2);
      c.globalAlpha = 1;
      const made = G.spriteMetrics ? G.spriteMetrics(sprite) : G.makeSprite(sprite);
      const logicalW = made.logicalW || made.w, logicalH = made.logicalH || made.h;
      const scale = Math.max(2, Math.min(7, Math.floor(Math.min((w - 24) / (logicalW + 2), (h - 28) / (logicalH + 2)))));
      G.drawSprite(c, sprite, frame, w / 2, h - 19, false, scale);
      if (canvas.dataset.previewLocked === "true") {
        c.globalCompositeOperation = "source-atop"; c.fillStyle = "#252a40"; c.fillRect(0, 0, w, h); c.globalCompositeOperation = "source-over";
        c.fillStyle = "rgba(17,21,34,0.56)"; c.fillRect(0, 0, w, h);
        c.font = G.text.font(28, 700); c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = "#94b0c2"; c.fillText("?", w / 2, h / 2);
      }
    });
  }

  function buildCostumesTab() {
    const wardrobe = G.ensureCostumes();
    const selected = G.costumeById(wardrobe.selected);
    let html = `<div class="form-card wardrobe-intro">
      <h2>🧵 Wardrobe · ${selected.icon} ${selected.name}</h2>
      <div class="tagline">One outfit dresses every form — including forms added later.</div>
      <div class="cosmetic-note">Cosmetic only: outfits never change health, speed, damage, or difficulty.</div>
    </div>`;
    for (const costume of G.COSTUMES) {
      const unlocked = wardrobe.unlocked.includes(costume.id);
      const wearing = wardrobe.selected === costume.id;
      const swatches = costume.swatches.map((color) =>
        `<span class="costume-swatch" style="background:${color}"></span>`).join("");
      html += `<div class="form-card costume-card ${wearing ? "current" : ""} ${unlocked ? "" : "locked"}">
        <div class="costume-heading">
          <h2>${costume.icon} ${costume.name}${wearing ? ` <span class="wearing-label">WEARING</span>` : ""}</h2>
          <span class="costume-swatches" aria-label="Costume colors">${swatches}</span>
        </div>
        <div class="tagline">${costume.tagline}</div>
        ${unlocked
          ? `<button data-costume="${costume.id}" ${wearing ? "disabled" : ""}>${wearing ? "Equipped" : "Wear on every form"}</button>`
          : `<div class="unlock-progress">🔒 ${costume.hint}</div>`}
      </div>`;
    }
    return html;
  }

  function buildFormsTab() {
    let html = "";
    for (const id of G.formOrder) {
      const f = G.forms[id];
      if (f.invalid) continue;
      const unlocked = G.formUnlocked(id);
      const ready = G.formReady(id);
      const current = id === G.state.formId;
      if (unlocked) {
        html += `<div class="form-card ${current ? "current" : ""}">
          <h2>${f.icon} ${f.name} <span class="lvl">Lv${G.formLevel(id)}</span></h2>
          <div class="tagline">${f.tagline}</div>
          <div class="passive-rule"><strong>◆ ${f.passive.name}</strong><span>${f.passive.description}</span></div>
          <div>❤️ ${f.hearts} &nbsp; 👟 ${f.speed} &nbsp; ${dmgChip(G.abilities[f.basic] ? G.abilities[f.basic].type : "blunt")}</div>
          <button data-become="${id}" ${current ? "disabled" : ""}>${current ? "You are this!" : "Become " + f.name}</button>
        </div>`;
      } else if (ready) {
        const echo = G.formEchoFor ? G.formEchoFor(id) : null;
        const echoMap = echo && G.maps[echo.mapId];
        html += `<div class="form-card ready">
          <h2>${f.icon} ${f.name} <span class="ready-label">CHALLENGE COMPLETE</span></h2>
          <div class="tagline">${f.tagline}</div>
          <div class="unlock-progress">${G.unlockHint(id)}</div>
          ${echo ? `<div class="unlock-progress">✦ Echo waiting ${echo.mapId === G.state.mapId ? "nearby" : "in " + (echoMap ? echoMap.name : echo.mapId)}</div>
            <button data-form-echo-guide="${id}">Guide me to the echo</button>`
          : `<div class="unlock-progress">Win a battle and watch what remains.</div>`}
        </div>`;
      } else {
        html += `<div class="form-card locked">
          <h2>❓ ???</h2>
          <div class="tagline">Form challenge</div>
          <div class="unlock-progress">${G.unlockHint(id)}</div>
        </div>`;
      }
    }
    return html;
  }

  function buildQuestsTab() {
    const forms = G.unlockedForms().slice().sort((a, b) => {
      if (a === G.state.formId) return -1;
      if (b === G.state.formId) return 1;
      const aLeft = G.forms[a].quests.some((quest) => !G.questsDone.includes(quest.id));
      const bLeft = G.forms[b].quests.some((quest) => !G.questsDone.includes(quest.id));
      return Number(bLeft) - Number(aLeft) || G.formOrder.indexOf(a) - G.formOrder.indexOf(b);
    });
    if (!masteryFormId || !forms.includes(masteryFormId)) masteryFormId = forms.includes(G.state.formId) ? G.state.formId : forms[0];
    const form = G.forms[masteryFormId];
    const activeLessons = new Set((G.relevantMasteryQuests ? G.relevantMasteryQuests(3) : []).map((entry) => entry.quest.id));
    const completed = form.quests.filter((quest) => G.questsDone.includes(quest.id)).length;
    let html = `${buildLessonBook()}<section class="mastery-intro"><div><span class="eyebrow">MASTERY</span><h2>Learn by playing</h2>
      <p>Your most relevant unfinished lesson appears automatically in the field. Changing form or mixing an art changes what the game follows.</p></div>
      <span>NO TRACKING REQUIRED</span></section><section class="mastery-console">
      <div class="mastery-picker" aria-label="Choose a form">${forms.map((id) => {
        const candidate = G.forms[id];
        const done = candidate.quests.filter((quest) => G.questsDone.includes(quest.id)).length;
        return `<button data-mastery-form="${id}" data-nav-zone="mastery-forms" class="${id === masteryFormId ? "active" : ""}"><span>${candidate.icon}</span><strong>${escapeHtml(candidate.name)}</strong><small>${done}/${candidate.quests.length}</small></button>`;
      }).join("")}</div>
      <div class="mastery-focus">
        <header><div><span class="eyebrow">FORM MASTERY</span><h2>${form.icon} ${escapeHtml(form.name)}</h2></div><strong>LV ${G.formLevel(form.id)}</strong></header>
        <p>${escapeHtml(form.tagline)}</p>
        <div class="mastery-progress"><i style="width:${Math.round(100 * completed / Math.max(1, form.quests.length))}%"></i></div>
        <div class="mastery-quest-list">${form.quests.map((quest) => {
          const prog = G.questProgress(quest);
          const done = G.questsDone.includes(quest.id);
          const active = activeLessons.has(quest.id);
          return `<article class="mastery-quest ${done ? "done" : ""} ${active ? "active" : ""}"><span>${done ? "✓" : active ? "◆" : "◇"}</span><div><strong>${escapeHtml(quest.text)}</strong><small>${done ? "Lesson complete" : `${prog}/${quest.count}${active ? " · Shown while playing" : ""}`}</small></div>
            ${active && !done ? `<b>ACTIVE</b>` : ""}</article>`;
        }).join("")}</div>
      </div>
    </section>`;
    const bosses = Object.values(G.enemies).filter((enemy) => enemy.miniboss);
    if (bosses.length) {
      const found = bosses.filter((enemy) => (G.state.items || []).includes(enemy.trophy)).length;
      html += `<section class="trophy-summary"><span>🏆</span><div><strong>Guardian trophies · ${found}/${bosses.length}</strong><small>${found === bosses.length ? "The Guardian Compass is yours." : "Defeat hidden guardians to reveal the Hero Board."}</small></div>
        <div>${bosses.map((boss) => `<i class="${(G.state.items || []).includes(boss.trophy) ? "found" : ""}" title="${escapeHtml((G.state.items || []).includes(boss.trophy) ? boss.trophyName : "Unknown trophy")}"></i>`).join("")}</div></section>`;
    }
    return html;
  }

  function atlasRegions() {
    return G.WAYFINDER_REGIONS.concat(G.WORLDWAKE_REGIONS || []);
  }

  function atlasRegionFound(id) {
    if (G.journeyStop && G.journeyStop(id)) return G.wayfinderDiscovered(id) || G.state.mapId === id;
    const legacy = G.wayfinderRegion(id);
    return legacy ? G.wayfinderDiscovered(id) : G.ensureWorldwake().discovered.includes(id);
  }

  function atlasCurrentRegion() {
    if (G.state.mapId === "playerHouse") return "town";
    if (G.wayfinderRegionInfo(G.state.mapId)) return G.state.mapId;
    const exit = G.state.mapDef && G.state.mapDef.bossTrial && G.state.mapDef.bossTrial.exit;
    if (exit && G.wayfinderRegionInfo(exit.map)) return exit.map;
    if (G.state.mapId === "town" || G.state.mapId === "playerHouse") return "overworld";
    return "overworld";
  }

  function atlasRegionForMap(mapId) {
    if (G.wayfinderRegionInfo(mapId)) return mapId;
    const map = G.maps[mapId];
    const exit = map && map.bossTrial && map.bossTrial.exit;
    if (exit && G.wayfinderRegionInfo(exit.map)) return exit.map;
    if (mapId === "town" || mapId === "playerHouse" || mapId === "dungeon") return "overworld";
    return "overworld";
  }

  function atlasSelectedRegion() {
    const current = atlasCurrentRegion();
    if (!G.wayfinderRegionInfo(atlasSelectedId)) atlasSelectedId = current;
    return G.wayfinderRegionInfo(atlasSelectedId) || G.wayfinderRegionInfo(current);
  }

  function atlasInboundLock(id) {
    let locked = null;
    let foundRoute = false;
    for (const map of Object.values(G.maps)) for (const cell of Object.values(map.legend || {})) {
      if (!cell.portal || cell.portal.map !== id) continue;
      foundRoute = true;
      const reason = G.world.portalBlockReason(cell);
      if (!reason) return null;
      if (!locked) locked = reason;
    }
    return foundRoute ? locked : null;
  }

  function atlasLandmarksForRegion(id) {
    return G.discoveredWayfinderLandmarks().filter((map) =>
      map.bossTrial && map.bossTrial.exit && map.bossTrial.exit.map === id);
  }

  function buildWorldAtlas() {
    const current = atlasCurrentRegion();
    const selected = atlasSelectedRegion();
    const roadStop = G.journeyStop && G.journeyStop(selected.id);
    const mainGoal = G.currentTask ? G.currentTask() : null;
    const canTravel = G.canWayfinderTravel();
    const legendEcho = G.legendEchoFor && G.legendEchoFor(G.state.formId);
    const legendRegion = legendEcho ? atlasRegionForMap(legendEcho.mapId) : null;
    const nodesById = Object.fromEntries(G.WAYFINDER_ATLAS_NODES.map((node) => [node.id, node]));
    const lines = G.WAYFINDER_ATLAS_EDGES.map(([from, to]) => {
      const a = nodesById[from], b = nodesById[to];
      const open = atlasRegionFound(from) && atlasRegionFound(to);
      return `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" class="${open ? "known" : "unknown"}"/>`;
    }).join("");
    const nodes = G.WAYFINDER_ATLAS_NODES.map((node) => {
      const region = G.wayfinderRegionInfo(node.id);
      const found = atlasRegionFound(node.id);
      const here = current === node.id;
      const awake = G.wayfinderPostActivated(node.id);
      const incidentCount = G.incidentsForMap ? G.incidentsForMap(node.id).length : 0;
      const storyRoute = !!(mainGoal && mainGoal.mapId === node.id && !mainGoal.complete);
      const legendRoute = legendRegion === node.id;
      const classes = [found ? "known" : "unknown", here ? "here" : "", awake ? "awake" : "",
        selected.id === node.id ? "selected" : "", incidentCount ? "incident" : "", storyRoute ? "story-route" : "",
        legendRoute ? "legend-route" : ""].filter(Boolean).join(" ");
      return `<button class="atlas-node ${classes}" style="left:${node.x}%;top:${node.y}%" data-map-node="${node.id}"
        aria-label="${found ? escapeHtml(region.name) : "Undiscovered region"}${here ? ", you are here" : ""}">
        <span class="atlas-icon">${found ? region.icon : "?"}</span>
        <span class="atlas-name">${found ? escapeHtml(region.name) : "Unknown"}</span>
        ${incidentCount ? `<span class="atlas-incident-count">⚑${incidentCount}</span>` : ""}
        ${storyRoute ? `<span class="atlas-story-badge">MAIN PATH</span>` : ""}
        ${legendRoute ? `<span class="atlas-legend-badge">✦ LEGEND</span>` : ""}
        ${here ? `<span class="you-are-here">YOU ARE HERE</span>` : ""}
      </button>`;
    }).join("");

    const found = atlasRegionFound(selected.id);
    const here = current === selected.id;
    const awake = G.wayfinderPostActivated(selected.id);
    const isWorldwake = !!(G.worldwakeRegion && G.worldwakeRegion(selected.id));
    const inboundLock = atlasInboundLock(selected.id);
    const requirement = inboundLock ? inboundLock.text : selected.stars ? `${selected.stars} stars required` : "Open road";
    const landmarks = atlasLandmarksForRegion(selected.id);
    const incidents = G.incidentsForMap ? G.incidentsForMap(selected.id) : [];
    const travelAttr = isWorldwake ? `data-worldwake-region="${selected.id}"` : `data-travel-region="${selected.id}"`;
    let action = "";
    if (roadStop) {
      action = `<div class="atlas-lock">${here ? "Use the local map for the next turn." : found ? "Follow the roads to reach this stop." : escapeHtml(selected.clue)}</div>`;
    } else if (found && awake) {
      action = `<button class="atlas-travel" ${travelAttr} ${here || !canTravel ? "disabled" : ""}>${here ?
        "You are here" : canTravel ? `Travel to ${escapeHtml(selected.name)}` : "Travel unavailable"}</button>`;
    } else if (found) {
      action = `<div class="atlas-lock">Find this region's glowing Wayfinder Post to add it to the travel network.</div>`;
    } else {
      action = `<div class="atlas-lock">${inboundLock ? escapeHtml(inboundLock.text) : "Discover this region on foot to awaken its route."}</div>`;
    }

    const purification = isWorldwake && G.worldwakePurified(selected.id)
      ? `<span class="atlas-status good">WORLD MARK RESTORED</span>` : "";
    const road = G.JOURNEY_STOPS ? `<section class="journey-road"><div class="eyebrow">THE ROAD TO SUNRISE</div><div class="journey-stops" aria-label="Story road stops">${G.JOURNEY_STOPS.map(stop=>{
      const visited=atlasRegionFound(stop.id),active=current===stop.id;
      return `<button data-map-node="${stop.id}" data-nav-zone="story-road" class="${active?"here":""} ${selected.id===stop.id?"selected":""}"><span>${stop.icon}</span><strong>${escapeHtml(stop.name)}</strong><small>${active?"YOU ARE HERE":mainGoal?.mapId===stop.id?"NEXT STEP":visited?"VISITED":"AHEAD"}</small></button>`;
    }).join("")}</div><p>Greenfield ↔ Orchard Road ↔ Lantern Reach ↔ Toll Bridge ↔ Sunrise. The Heartwood branches north from Orchard Road.</p></section>` : "";
    return `${road}<div class="atlas-detail form-card ${here ? "current" : ""}">
        <div class="atlas-detail-heading"><h2>${found || roadStop ? `${selected.icon} ${escapeHtml(selected.name)}` : "❔ Undiscovered region"}</h2>
          ${here ? `<span class="atlas-status here">CURRENT LOCATION</span>` : purification}</div>
        <div class="tagline">${escapeHtml(selected.clue)}</div>
        ${roadStop ? "" : `<div class="atlas-facts"><span>🚪 ${escapeHtml(requirement)}</span><span>${awake ? "🧭 Post awakened" : "◇ Post unknown"}</span></div>`}
        ${action}
      </div><div class="atlas-world" aria-label="World route map">
        <svg class="atlas-routes" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${lines}</svg>
        <div class="atlas-old-label">THE OLD WORLD</div><div class="atlas-wake-label">THE WORLDWAKE ROAD</div>
        ${nodes}
      </div>
      ${roadStop ? "" : `<div class="atlas-detail form-card ${here ? "current" : ""}">
        <div class="atlas-detail-heading"><h2>${found ? `${selected.icon} ${escapeHtml(selected.name)}` : "❔ Undiscovered region"}</h2>
          ${here ? `<span class="atlas-status here">CURRENT REGION</span>` : purification}</div>
        <div class="tagline">${escapeHtml(selected.clue)}</div>
        <div class="atlas-facts">
          <span>🚪 ${escapeHtml(requirement)}</span>
          <span>${awake ? "🧭 Post awakened" : "◇ Post unknown"}</span>
        </div>
        ${landmarks.length ? `<div class="atlas-landmark-chips"><strong>KNOWN LANDMARKS</strong>${landmarks.map((map) =>
          `<span>◆ ${escapeHtml(map.name)}</span>`).join("")}</div>` : ""}
        ${incidents.length ? `<div class="atlas-incidents"><strong>⚑ ACTIVE SITUATIONS</strong>${incidents.map((incident) =>
          `<div class="quest-row"><span>${incident.icon} ${escapeHtml(incident.name)}<small>${escapeHtml(incident.text)}</small></span><span class="prog">${G.incidentProgressLabel(incident)}</span></div>`).join("")}</div>` : ""}
      </div>`}`;
  }

  function localMapExits() {
    if (G.localJourneyRoutes) return G.localJourneyRoutes().map(route=>({
      ...route,reason:route.reason?{text:route.reason}:null,
    }));
    const exits = [];
    const seen = new Set();
    for (const row of G.state.grid || []) for (const cell of row || []) {
      if (!cell || !cell.portal || seen.has(cell.portal.map)) continue;
      seen.add(cell.portal.map);
      exits.push({
        name: (G.maps[cell.portal.map] && G.maps[cell.portal.map].name) || cell.portal.map,
        reason: G.world.portalBlockReason(cell),
      });
    }
    return exits;
  }

  function drawLocalAtlas() {
    const canvas = menuEl.querySelector("#local-atlas-canvas");
    if (!canvas || !G.state.grid) return;
    const width = 900;
    const height = Math.max(260, Math.min(520, Math.round(width * G.state.mapH / G.state.mapW)));
    canvas.width = width;
    canvas.height = height;
    const c = canvas.getContext("2d");
    const sx = width / G.state.mapW;
    const sy = height / G.state.mapH;
    const colors = { tree: "#1e5f4e", water: "#3b5dc9", wall: "#333c57", rock: "#566c86",
      floor: "#4a5b74", path: "#8a6538", grass: "#257179" };
    c.fillStyle = "#1a1c2c";
    c.fillRect(0, 0, width, height);
    for (let y = 0; y < G.state.mapH; y++) for (let x = 0; x < G.state.mapW; x++) {
      const cell = G.state.grid[y][x];
      const storyGate=G.openingCellBlocked && G.openingCellBlocked(x*G.TILE+8,y*G.TILE+8);
      c.fillStyle = storyGate ? "#b13e53" : colors[cell.tile] || colors.grass;
      c.fillRect(Math.floor(x * sx), Math.floor(y * sy), Math.ceil(sx) + 1, Math.ceil(sy) + 1);
      if (cell.portal) {
        const blocked = G.world.portalBlockReason(cell);
        c.fillStyle = blocked ? "#b13e53" : "#ffcd75";
        c.fillRect(Math.floor(x * sx), Math.floor(y * sy), Math.max(3, Math.ceil(sx)), Math.max(3, Math.ceil(sy)));
      }
    }
    const post = G.state.wayfinderPost;
    const target=G.guidanceTarget && G.guidanceTarget();
    if(target && target.spatial!==false && Number.isFinite(target.x)) {
      c.fillStyle="#ffcd75";c.save();c.translate(target.x/G.TILE*sx,target.y/G.TILE*sy);c.rotate(Math.PI/4);c.fillRect(-6,-6,12,12);c.restore();
    }
    if (post) {
      const x = post.x / G.TILE * sx;
      const y = post.y / G.TILE * sy;
      c.fillStyle = "#73eff7";
      c.beginPath(); c.arc(x, y, Math.max(5, Math.min(sx, sy) * 1.15), 0, Math.PI * 2); c.fill();
      c.strokeStyle = "#f4f4f4"; c.lineWidth = 2; c.stroke();
    }
    const legendEcho = G.currentLegendEcho && G.currentLegendEcho();
    if (legendEcho) {
      const x = legendEcho.x / G.TILE * sx;
      const y = legendEcho.y / G.TILE * sy;
      const color = G.LEGEND_DEFS[legendEcho.formId].color;
      c.save(); c.translate(x, y); c.rotate(Math.PI / 4);
      c.fillStyle = color; c.fillRect(-7, -7, 14, 14);
      c.fillStyle = "#fff3c2"; c.fillRect(-3, -3, 6, 6);
      c.restore();
    }
    const px = G.state.player.x / G.TILE * sx;
    const py = G.state.player.y / G.TILE * sy;
    c.fillStyle = "#f4f4f4";
    c.beginPath(); c.arc(px, py, Math.max(5, Math.min(sx, sy)), 0, Math.PI * 2); c.fill();
    c.strokeStyle = "#ffcd75"; c.lineWidth = 3; c.stroke();
  }

  function buildLocalAtlas() {
    const exits = localMapExits();
    return `<div class="local-atlas form-card current">
      <div class="atlas-detail-heading"><h2>📍 ${escapeHtml(G.state.mapDef.name || G.state.mapId)}</h2><span class="atlas-status here">YOU ARE HERE</span></div>
      <canvas id="local-atlas-canvas" aria-label="Map of the current area"></canvas>
      <div class="local-map-legend"><span><i class="player"></i>You</span><span>◆ Next step</span><span><i class="post"></i>Wayfinder Post</span><span><i class="exit"></i>Exit</span><span><i class="locked-exit"></i>Closed gate</span></div>
    </div>
    <div class="form-card"><h2>🚪 Routes from here</h2>
      ${exits.length ? exits.map((exit) => `<div class="quest-row ${exit.reason ? "" : "done"}"><span>${exit.reason ? "🔒" : "➜"} ${escapeHtml(exit.name)}<small>${exit.direction||""}${exit.kind==="cart"?" · Talk to Parcel":" · Walk to the exit"}</small></span><span class="prog">${exit.reason ? escapeHtml(exit.reason.text) : "Open"}</span></div>`).join("") :
        `<div class="tagline">This place has no ordinary road out. Use its story exit or return portal.</div>`}
    </div>`;
  }

  function buildJourneyNotes() {
    const progress = G.wayfinderProgress();
    const journal = G.ensureWayfinder();
    const campaign = G.ensureWorldwake();
    const landmarks = G.discoveredWayfinderLandmarks();
    const canTravel = G.canWayfinderTravel();
    let html = `<button data-act="atlas-notes" class="atlas-notes-toggle" aria-expanded="${atlasNotesOpen}">📖 ${atlasNotesOpen ? "Hide journey notes" : "Journey notes & completion"}</button>`;
    if (!atlasNotesOpen) return html;
    html += `<section class="atlas-journal">
      <div class="form-card">
        <div class="quest-row"><span>Old-world regions</span><span class="prog">${progress.found}/${progress.total}</span></div>
        <div class="quest-row"><span>Worldwake regions</span><span class="prog">${campaign.discovered.length}/${G.WORLDWAKE_REGIONS.length}</span></div>
        <div class="quest-row"><span>Hidden landmarks</span><span class="prog">${progress.landmarksFound}/${progress.landmarksTotal}</span></div>
        <div class="quest-row"><span>World Marks</span><span class="prog">${campaign.marks.length}/${Object.keys(G.WORLDWAKE_MARKS).length}</span></div>
      </div>
      <div class="form-card"><h2>🎁 Wayfinder milestones</h2>
        <div class="quest-row ${journal.posts.length ? "done" : ""}"><span>Awaken your first post</span><span class="prog">${journal.posts.length ? "Post travel" : "Find one"}</span></div>
        <div class="quest-row ${journal.whistleClaimed ? "done" : ""}"><span>Discover 4 old-world regions</span><span class="prog">${journal.whistleClaimed ? "Whistle earned" : `${Math.min(4, progress.found)}/4`}</span></div>
        <div class="quest-row ${journal.rewardClaimed ? "done" : ""}"><span>Discover all 8 old-world regions</span><span class="prog">${journal.rewardClaimed ? "+3 ⭐ · landmark travel" : `${progress.found}/8`}</span></div>
      </div>
      <div class="form-card"><h2>📍 Discovered landmarks</h2>`;
    if (!landmarks.length) html += `<div class="tagline">Trials, dens, and the coliseum appear here after you enter them.</div>`;
    for (const map of landmarks) {
      html += `<div class="landmark-route"><span>✅ ${escapeHtml(map.name)}</span>${journal.rewardClaimed ?
        `<button class="travel-btn" data-travel-landmark="${map.id}" ${G.state.mapId === map.id || !canTravel ? "disabled" : ""}>${G.state.mapId === map.id ? "You are here" : "Travel"}</button>` :
        `<small>Complete The Long Way Around for direct travel.</small>`}</div>`;
    }
    html += `</div><div class="form-card"><h2>🛶 Caravan favors</h2>`;
    for (const favor of G.WORLDWAKE_FAVORS) {
      const done = campaign.favorsDone.includes(favor.id);
      const value = Math.min(favor.count, G.worldwakeFavorProgress(favor));
      html += `<div class="quest-row ${done ? "done" : ""}"><span>${done ? "✅" : "⬜"} ${escapeHtml(favor.name)}<small>${escapeHtml(favor.text)}</small></span><span class="prog">${value}/${favor.count}</span></div>`;
    }
    return html + `</div></section>`;
  }

  function buildWayfinderTab() {
    const canTravel = G.canWayfinderTravel();
    const goal = G.currentTask();
    return `<div class="atlas-header">
      <div><h2>🧭 Wayfinder Atlas</h2><div class="tagline">See where you are, follow the roads, and travel between awakened posts.</div></div>
      <div class="atlas-view-tabs">
        <button data-atlas-view="world" class="${atlasView === "world" ? "active" : ""}">WORLD</button>
        <button data-atlas-view="local" class="${atlasView === "local" ? "active" : ""}">LOCAL</button>
      </div>
    </div>
    <div class="atlas-story-callout"><span>${goal.icon}</span><div><strong>${escapeHtml(goal.label)} · ${escapeHtml(goal.short)}</strong><small>Your current task leads to ${escapeHtml(goal.destination)}.</small></div></div>
    ${atlasView === "world" ? buildWorldAtlas() : buildLocalAtlas()}
    <div class="atlas-travel-rule ${canTravel ? "ready" : ""}">🧭 ${escapeHtml(G.wayfinderTravelReason())}</div>
    ${buildJourneyNotes()}`;
  }

  function buildSunriseRequests() {
    const requests = G.sunriseRequests?.() || [];
    if (!requests.length) return "";
    return `<section class="form-card sunrise-promises"><span class="eyebrow">FRIENDS ALONG THE ROAD</span><h2>Small promises</h2><p>Choose a friend to help. You can follow one promise at a time.</p>
      ${requests.map(r => `<article class="sunrise-promise ${r.done ? "kept" : ""}"><div><strong>${escapeHtml(r.title)}</strong><span>${escapeHtml(r.name)} · ${escapeHtml(r.place)} · ${r.done ? "Promise kept" : r.ready ? "Good news — go tell them" : "Something to do"}</span></div><p>${r.pending ? `${escapeHtml(r.giftName)} waits beside ${escapeHtml(r.name)} in ${escapeHtml(r.place)}. Walk over it to collect your thanks.` : r.done ? escapeHtml(r.consequence||"Your help is remembered by your neighbours.") : escapeHtml(r.task)}</p><small>${r.reward?`${r.pending ? "Waiting to collect" : r.done ? "Received" : "Thanks"}: ${r.reward} town spirit`:escapeHtml(r.rewardText)}</small>${r.done?"":`<button data-follow-request="${r.id}" aria-pressed="${r.followed}">${r.followed?"Show the way":r.ready?`Visit ${escapeHtml(r.name)}`:"Follow this promise"}</button>`}</article>`).join("")}</section>`;
  }

  function buildLocalReports(){
    if(!G.incidentsAvailable?.())return '';
    return `<section class="form-card"><span class="eyebrow">OPTIONAL HELP</span><h2>Local reports</h2><p>People sometimes need a hand along roads you've visited. Help by fighting creatures or trying different forms and moves. Reports have no deadlines, and your chosen promise stays in Journey.</p>${G.incidentsUnlocked()?`<button data-menu-route="map">Read reports on the World map</button>`:`<button data-act="introduce-reports">Show local reports</button>`}</section>`;
  }

  function buildTownTab() {
    const town = G.ensureTown();
    const townName = escapeHtml(town.name);
    if (!town.founded) {
      return `<div class="form-card current">
        <h2>☀️ Found Your Town</h2>
        <div class="tagline">Claim your first new form to begin a home that grows with every kind of adventure.</div>
        <button data-act="found-town">Found town</button>
      </div>${buildSunriseRequests()}${buildLocalReports()}`;
    }

    const capacity = G.townCapacity();
    const festivalCost = G.townFestivalCost();
    const festivalActive = G.townFestivalActive();
    const projectCards = G.TOWN_PROJECTS.map((project) => {
      const built = G.townProjectBuilt(project.id);
      const affordable = town.spirit >= project.cost;
      return `<article class="town-project ${built ? "built" : affordable ? "affordable" : ""}">
        <div class="town-project-icon">${project.icon}</div>
        <div class="town-project-copy"><h3>${escapeHtml(project.name)}</h3><p>${escapeHtml(project.text)}</p><small>${escapeHtml(project.effect)}</small></div>
        ${built ? `<span class="town-built">BUILT</span>` : `<button data-town-project="${project.id}" ${affordable ? "" : "disabled"}>${project.cost} spirit</button>`}
      </article>`;
    }).join("");
    const beautyComplete = town.beautifications >= G.TOWN_BEAUTIFICATION_LIMIT;
    const feastReady = G.state.mapId === "town" &&
      (G.state.player.damageTaken > 0 || G.state.player.mana < G.playerMaxMana());

    return `<section class="town-hero form-card current">
      <div><span class="eyebrow">A HOME BUILT TOGETHER</span><h2>☀️ ${townName}</h2>
        <div class="tagline">Earn spirit out in the world. Choose what kind of town it becomes.</div></div>
      <div class="town-spirit-purse"><strong>${town.spirit}</strong><span>TOWN SPIRIT</span></div>
      <div class="town-stat-strip">
        <span><strong>LV ${G.townLevel()}</strong> town</span><span><strong>${town.residents}/${capacity}</strong> residents</span>
        <span><strong>${town.houses.length}</strong> houses</span><span><strong>${G.townProjectCount()}/5</strong> projects</span>
      </div>
      <div class="town-main-actions"><button data-act="visit-town" ${G.townTravelReason()?"disabled":""}>Return to Sunrise</button><button data-act="rename-town">Rename</button></div>
      ${G.townTravelReason()?`<p>${escapeHtml(G.townTravelReason())}</p>`:""}
    </section>
    ${buildSunriseRequests()}${buildLocalReports()}
    <section class="form-card town-works">
      <span class="eyebrow">LANDMARK PROJECTS</span><h2>🏗️ Civic Works</h2>
      <div class="tagline">Each project changes Sunrise Town, helps it flourish, and takes its place among the streets.</div>
      <div class="town-project-grid">${projectCards}</div>
    </section>
    <section class="form-card town-services">
      <span class="eyebrow">FOR THE NEIGHBOURS</span><h2>🤝 Community Fund</h2>
      <div class="town-service-grid">
        <article><div><strong>🎉 Hold a festival</strong><small>${G.townFestivalMinutes()} minutes · attracts ${G.townProjectBuilt("festivalStage") ? 2 : 1} resident${G.townProjectBuilt("festivalStage") ? "s" : ""} · every third raises town level</small></div>
          <button data-act="festival" ${festivalActive || town.spirit < festivalCost ? "disabled" : ""}>${festivalActive ? "Celebrating" : `${festivalCost} spirit`}</button></article>
        <article><div><strong>📨 Sponsor a newcomer</strong><small>${town.residents >= capacity ? "Build more capacity first" : "Welcome a new neighbour to town"}</small></div>
          <button data-act="sponsor-resident" ${town.residents >= capacity || town.spirit < G.townSponsorCost() ? "disabled" : ""}>${G.townSponsorCost()} spirit</button></article>
        <article><div><strong>🌷 Beautify the town</strong><small>${beautyComplete ? "Every planned corner is complete" : `Add lanterns, gardens, benches, and banners · ${town.beautifications}/${G.TOWN_BEAUTIFICATION_LIMIT}`}</small></div>
          <button data-act="beautify-town" ${beautyComplete || town.spirit < G.townBeautificationCost() ? "disabled" : ""}>${beautyComplete ? "Complete" : `${G.townBeautificationCost()} spirit`}</button></article>
        <article><div><strong>🍲 Host a town feast</strong><small>Served at home · fully restores hearts and mana</small></div>
          <button data-act="town-feast" ${!feastReady || town.spirit < 5 ? "disabled" : ""}>5 spirit</button></article>
      </div>
    </section>
    <section class="form-card town-guide">
      <h2>Where spirit flows</h2>
      <div class="quest-row"><span>Build on an empty town plot</span><span class="prog">${G.townHouseCost()} spirit</span></div>
      <div class="quest-row"><span>Five ordinary victories</span><span class="prog">+2 spirit</span></div>
      <div class="quest-row"><span>Claim a form / break a ward</span><span class="prog">+3 / +1</span></div>
      <div class="quest-row"><span>Incidents, Expeditions, Hero Board</span><span class="prog">major rewards</span></div>
      ${(G.state.items || []).includes("sunrise-banner") ? `<div class="quest-row done"><span>🚩 Sunrise Banner</span><span class="prog">festival duration ×2</span></div>` : ""}
    </section>`;
  }

  function buildExpeditionTab() {
    const progress = G.ensureExpeditionProgress();
    const run = G.state.expeditionRun;
    if (!run) {
      const longUnlocked = G.unlockedForms().length >= 5;
      return `<div class="form-card current expedition-intro">
        <span class="eyebrow">THE EVER-CHANGING ROAD</span><h2>◇ Manyfold Expeditions</h2>
        <div class="tagline">Start with a power that changes your build. Choose your risks, find new combinations, and bring the rewards home to Sunrise.</div>
        ${progress.lastRun?`<div class="expedition-memory"><strong>${progress.lastRun.outcome==="victory"?"Your last crossing succeeded":progress.lastRun.outcome==="defeat"?"Your last crossing taught you something":"You returned home"}</strong><p>${progress.lastRun.rooms}/${progress.lastRun.length} chambers · ${progress.lastRun.spirit} town spirit</p><small>${progress.lastRun.boons.map(id=>escapeHtml(G.EXPEDITION_BOONS[id]?.name||id)).join(" · ")||"A fresh build is waiting."}</small></div>`:""}
        <p class="next-reward">${progress.longestWin<3?"First goal: clear 3 chambers for 14 town spirit and a record star.":progress.longestWin<5?"Next goal: try a 5-chamber crossing with a different starting gift.":"Try a different starting gift and discover a new combination."}</p>
        <div class="quest-row"><span>Crossings begun</span><span class="prog">${progress.runs}</span></div>
        <div class="quest-row"><span>Victories</span><span class="prog">${progress.victories}</span></div>
        <div class="quest-row"><span>Farthest chamber</span><span class="prog">${progress.bestRoom}</span></div>
        <div class="quest-row"><span>Longest crossing</span><span class="prog">${progress.longestWin || "—"}</span></div>
        <div class="choice-setting"><span>Path length</span><div class="choice-strip">
          <button aria-pressed="${expeditionLengthChoice === "3"}" data-expedition-length="3" data-nav-zone="expedition-length" class="${expeditionLengthChoice === "3" ? "active" : ""}">Short · 3</button>
          <button aria-pressed="${expeditionLengthChoice === "5"}" data-expedition-length="5" data-nav-zone="expedition-length" class="${expeditionLengthChoice === "5" ? "active" : ""}">Trail · 5</button>
          ${longUnlocked ? `<button aria-pressed="${expeditionLengthChoice === "7"}" data-expedition-length="7" data-nav-zone="expedition-length" class="${expeditionLengthChoice === "7" ? "active" : ""}">Deep · 7</button>` : ""}
          ${G.unlockedForms().length >= 10 ? `<button aria-pressed="${expeditionLengthChoice === "9"}" data-expedition-length="9" data-nav-zone="expedition-length" class="${expeditionLengthChoice === "9" ? "active" : ""}">Worldfold · 9</button>` : ""}
        </div></div>
        <button data-act="start-expedition">Choose a starting gift</button>
        <p>${progress.boonsSeen.length}/${Object.keys(G.EXPEDITION_BOONS).length} gifts discovered · gifts last for this crossing</p>
      </div><div class="form-card"><h2>Crossing the Manyfold</h2>
        <div class="quest-row"><span>① Choose a route</span><span class="prog">danger and treasure</span></div>
        <div class="quest-row"><span>② Overcome the chamber</span><span class="prog">your adventure is untouched</span></div>
        <div class="quest-row"><span>③ Claim one gift</span><span class="prog">fades when you return</span></div>
        <div class="quest-row"><span>④ Defeat the final champion</span><span class="prog">town rewards</span></div></div>
        <div class="form-card"><h2>Your discoveries</h2><div class="expedition-boon-list">${Object.entries(G.EXPEDITION_BOONS).map(([id,boon])=>`<p><strong>${boon.icon} ${escapeHtml(boon.name)}</strong><br>${progress.boonsSeen.includes(id)?escapeHtml(boon.text):"Find this gift on a crossing."}</p>`).join("")}</div></div>`;
    }

    const boonCatalog = G.EXPEDITION_BOONS || {};
    const boonNames = Object.entries(run.boons).filter(([, count]) => count).map(([id, count]) => {
      const boon = boonCatalog[id];
      return boon ? `${boon.icon} ${boon.name}${count > 1 ? ` ×${count}` : ""}` : id;
    });
    let body = `<div class="form-card current"><span class="eyebrow">CROSSING IN PROGRESS</span>
      <h2>◇ Chamber ${Math.min(run.room + 1, run.length)}/${run.length}</h2>
      <div class="quest-row"><span>Chambers cleared</span><span class="prog">${run.wins}</span></div>
      <div class="tagline">${boonNames.length ? boonNames.join(" · ") : "Choose the gift that will shape this crossing."}</div>
      <p>Build stays available above. Borrow a matching art before the next fight.</p></div>`;
    if (run.phase === "route") {
      body += `<div class="expedition-choice-grid">${run.routeChoices.map((route) => `<button class="expedition-choice" data-expedition-route="${route.id}">
        <span class="choice-icon">${route.icon}</span><strong>${escapeHtml(route.name)}</strong><small>${escapeHtml(route.risk)}</small><em>${escapeHtml(route.reward)}</em>
      </button>`).join("")}</div>`;
    } else if (run.phase === "reward") {
      body += `<div class="form-card"><h2>${run.openingDraft?"What kind of crossing will this be?":"Choose one gift"}</h2><div class="tagline">${run.openingDraft?"Pick a power, then use Build to pair it with your arts.":"The Manyfold lends its power only until you return home."}</div></div>
        <div class="expedition-choice-grid draft-grid">${run.draftOptions.map((option, index) => {
          if(option.kind === "ability"){
            const art=G.abilities[option.id],form=G.playerForm(),loadout=G.getLoadout(form.id),earned=art&&G.availableAbilities().includes(art.id);
            const terms=art?`${G.DAMAGE_TYPES[art.type].name} · ${art.style} · ${G.abilityManaCost(art)} mana · ${Math.round(G.abilityCooldown(art)*100)/100}s recovery`:"This art is unavailable.";
            const slots=Array.from({length:form.slots},(_,i)=>{
              const slot=i+1,old=G.abilities[loadout[slot]],label=["A","B","C"][slot];
              return `<button data-expedition-draft="${index}" data-expedition-slot="${slot}" data-nav-id="draft-${index}-${slot}" ${earned?"":"disabled"}>Borrow in ${label}<small>${old?`Replaces ${escapeHtml(old.name)}`:"Empty mix slot"}</small></button>`;
            }).join("");
            return `<article class="expedition-choice expedition-art-draft"><div class="expedition-draft-head"><span class="choice-icon">${option.icon}</span><strong>${escapeHtml(option.name)}</strong></div>
              <small>${escapeHtml(terms)}</small>
              <em>${escapeHtml(form.name)} · A stays ${escapeHtml(G.abilities[loadout[0]].name)}</em>
              ${earned?"":"<small>This art is no longer earned; choose another gift.</small>"}<div class="expedition-draft-slots">${slots}</div><small>${escapeHtml(art?.description||option.text)}</small></article>`;
          }
          return `<button class="expedition-choice" data-expedition-draft="${index}">
          <span class="choice-icon">${option.icon}</span><strong>${escapeHtml(option.name)}</strong><small>${escapeHtml(option.text)}</small><em>CLAIM</em>
        </button>`;
        }).join("")}</div>`;
    } else {
      body += `<div class="form-card"><h2>${escapeHtml(run.roomName||"The chamber is waiting")}</h2><div class="tagline">Return to battle. A new gift will appear when the last foe falls.</div></div>`;
    }
    return body + `<div class="form-card"><button data-act="abandon-expedition" class="danger">Return home</button></div>`;
  }

  function buildGauntletTab() {
    const pool = G.gauntletBossPool();
    const current = G.state.gauntletRun;
    if (current) {
      return `<div class="form-card current">
        <h2>🏟 Gauntlet in progress</h2>
        <div class="tagline">Round ${Math.min(current.index + 1, current.bosses.length)}/${current.bosses.length} · ${current.recovery ? "campfires lit" : "unbroken procession"}</div>
        <div class="quest-row"><span>Guardians defeated</span><span class="prog">${current.wins}</span></div>
      </div>`;
    }
    const choices = [3, 5, 8].filter((count) => count <= pool.length);
    const runChoices = choices.map(String).concat("all");
    if (!runChoices.includes(String(gauntletCountChoice))) gauntletCountChoice = runChoices[0];
    return `<div class="form-card current">
      <h2>🏟 Manyfold Gauntlet</h2>
      <div class="tagline">Choose how many defeated guardians to face in succession. Their order changes with every procession.</div>
      <div class="quest-row"><span>Available guardians</span><span class="prog">${pool.length}</span></div>
      <div class="quest-row"><span>Recovery record</span><span class="prog">${G.state.gauntletBest || 0}</span></div>
      <div class="quest-row"><span>Iron record</span><span class="prog">${G.state.gauntletIronBest || 0}</span></div>
      <div class="choice-setting"><span>Run length</span><div class="choice-strip">${runChoices.map((value) => `<button data-gauntlet-count="${value}" data-nav-zone="gauntlet-length" class="${String(gauntletCountChoice) === value ? "active" : ""}">${value === "all" ? `All ${pool.length}` : value} bosses</button>`).join("")}</div></div>
      <button data-gauntlet-recovery data-nav-zone="gauntlet-options" class="choice-toggle ${gauntletRecoveryChoice ? "active" : ""}" aria-pressed="${gauntletRecoveryChoice}"><span>🔥 Campfires between rounds</span><small>${gauntletRecoveryChoice ? "ON · restore all hearts and 3 mana" : "OFF · one unbroken procession"}</small></button>
      <button data-act="start-gauntlet">Enter the gauntlet</button>
    </div>
    <div class="form-card">
      <h2>🏆 Records</h2>
      <div class="tagline">A new personal best awards one star. Defeat the full procession to earn the Manyfold Crown: +2 maximum mana and one Second Wind in every gauntlet.</div>
      ${(G.state.items || []).includes("manyfold-crown") ? `<div class="quest-row done"><span>👑 Manyfold Crown</span><span class="prog">14 mana · Second Wind ready</span></div>` : ""}
    </div>`;
  }

  function buildHeroBoardTab() {
    const board = G.ensureHeroBoard();
    const progress = G.heroContractProgress();
    const milestones = [
      [3, "🎗 Wayfarer Ribbon", "leaves a shining trail"],
      [6, "🚩 Sunrise Banner", "festivals earn double spirit"],
      [10, "✨ Heroic Halo", "shines above every form"],
    ];
    let html = `<div class="form-card current">
      <h2>🧭 Hero Board</h2>
      <div class="tagline">Answer calls from across the world: explore forgotten roads, mix unlikely arts, change form, and face old guardians anew.</div>
      <div class="quest-row"><span>Renown</span><span class="prog">${board.renown}</span></div>
      <div class="quest-row"><span>Contracts completed</span><span class="prog">${board.completed}</span></div>`;
    if (progress) {
      html += `<div class="quest-row"><span>${progress.def.icon} ${progress.def.name}</span><span class="prog">${progress.label}</span></div>
        <div class="tagline">${progress.def.text}</div>`;
    } else {
      html += `<div class="tagline">A fresh request waits: patrols, lost roads, broken wards, strange combinations, or a guardian seeking another duel.</div>
        <button data-act="accept-contract">Take the next request</button>`;
    }
    html += `</div><div class="form-card"><h2>🏅 Renown rewards</h2>`;
    for (const [at, name, effect] of milestones) {
      html += `<div class="quest-row ${board.renown >= at ? "done" : ""}"><span>${name}</span><span class="prog">${board.renown >= at ? effect : `${board.renown}/${at}`}</span></div>`;
    }
    html += `<div class="tagline">Every completed request awards +1 star and 11–20 town spirit. The board never stays empty for long.</div></div>`;
    return html;
  }

  /* ---------- Form Workshop error panel ---------- */
  function closeWorkshop() {
    const el = document.getElementById("workshop-errors");
    workshopOpen = false;
    el.classList.add("hidden");
    G.menuController.reset(el);
    G.input.clearTaps();
  }

  function showWorkshop() {
    if (!G.workshopErrors.length) return;
    const el = document.getElementById("workshop-errors");
    el.innerHTML = `<div class="panel">
      <h1>🛠 The Form Workshop needs attention</h1>
      <p>Some forms or arts could not awaken. The rest of the adventure is ready:</p>
      <ul>${G.workshopErrors.map((e) => `<li><b>${e.where}:</b> ${e.msg}</li>`).join("")}</ul>
      <button id="workshop-ok">Continue with the forms that are ready ▶</button>
    </div>`;
    workshopOpen = true;
    el.classList.remove("hidden");
    document.getElementById("workshop-ok").addEventListener("click", closeWorkshop);
    if (G.input.hasGamepad) G.menuController.focusDefault(el, document.getElementById("workshop-ok"));
  }

  function updateWorkshopController(dt) {
    if (!workshopOpen) return;
    const el = document.getElementById("workshop-errors");
    G.menuController.update(el, {
      preferred: document.getElementById("workshop-ok"),
      onBack: closeWorkshop,
    }, dt);
  }

  return {
    toast, banner, dialogue, update, drawHUD, resizeOverlay, fieldPanelBlocked, drawDialogueChoices,
    fieldQuiet:()=>fieldQuiet.t>=.6 && !bannerData,
    openMenu, openMap, openExpedition, closeMenu, toggleMenu, updateControllerMenu,
    showWorkshop, updateWorkshopController,
    openFormWheel, closeFormWheel, aimFormWheel, commitFormWheel, updateFormWheel,
    openArtMixer, closeArtMixer, updateArtMixer,
    get menuOpen() { return menuOpen; },
    get workshopOpen() { return workshopOpen; },
    get formWheelOpen() { return formWheelOpen; },
    get artMixerOpen() { return artMixerOpen; },
    get dialogueOpen() { return !!dialogueData; },
    get dialogueQueueLength() { return dialogueQueue.length + (dialogueData ? 1 : 0); },
  };
})();
