import * as THREE from 'three';
import { buildCharacterModel } from '../models/characterBuilder.js';
import { DIVERGENT_FIST_STATS } from '../characters/yuji/divergent_fist_stats.js';
import { applyDivergentFistAnimation } from '../characters/yuji/divergent_fist_anim.js';
import { getMoveset } from './movesets.js';

export class Fighter {
  constructor(scene, characterId, startPos, maxHp = 100, meta = {}) {
    this.scene = scene;
    this.characterId = characterId;
    this.maxHp = maxHp;
    this.hp = maxHp;
    this.meta = meta; // e.g. { gradeLevel: 1..5, coinReward: 15..300, homePos, label, glowHex }
    this.ult = 0;
    this.awakened = false;
    this.awakenTimer = 0;

    const built = buildCharacterModel(characterId);
    this.root = built.root;
    this.rig = built.rig;
    this.root.position.copy(startPos);
    scene.add(this.root);

    this.vel = new THREE.Vector3();
    this.posY = 0;
    this.velY = 0;
    this.fallTumble = 0;
    this.isFallingFromHit = false;
    this.dashGhostTimer = 0;
    this.wispTimer = 0;
    this.hitFlashTimer = 0;
    this.facingAngle = characterId === 'yuji' ? Math.PI : 0;
    this.root.rotation.y = this.facingAngle;

    this.blocking = false;
    this.blockStartTime = 0;
    this.guardMeter = 100;

    this.stunTimer = 0;
    this.guardBrokenTimer = 0;
    this.knockdownTimer = 0;
    this.invulnTimer = 0;
    this.respawnTimer = 0;

    this.dashTimer = 0;
    this.dashCooldown = 0;
    this.evasiveCooldown = 0;

    this.comboStep = 0;
    this.comboResetTimer = 0;
    this.activeMove = null;
    this.cooldowns = { 1: 0, 2: 0, 3: 0, 4: 0 };
    this.pendingDelayedHit = null;
    this.walkCycle = 0;
  }

  swapCharacter(newCharId) {
    if (this.characterId === newCharId) return;
    const pos = this.root.position.clone();
    const rotY = this.root.rotation.y;
    this.scene.remove(this.root);
    this.characterId = newCharId;
    const built = buildCharacterModel(newCharId);
    this.root = built.root;
    this.rig = built.rig;
    this.root.position.copy(pos);
    this.root.rotation.y = rotY;
    this.scene.add(this.root);
  }

  getForward() {
    return new THREE.Vector3(Math.sin(this.facingAngle), 0, Math.cos(this.facingAngle)).normalize();
  }

  isStunned() {
    return this.stunTimer > 0 || this.guardBrokenTimer > 0 || this.knockdownTimer > 0;
  }

  // Genuine JJS Falling / Ragdoll Invincibility (I-Frames on knockdown/launch, NOT normal jump)
  isInvincible() {
    return this.invulnTimer > 0 || this.knockdownTimer > 0 || this.isFallingFromHit;
  }

  triggerFall(launchY = 7.5, duration = 1.25) {
    this.knockdownTimer = Math.max(this.knockdownTimer, duration);
    this.velY = Math.max(this.velY, launchY);
    this.isFallingFromHit = true;
    this.fallTumble = 0;
  }

  startJump() {
    if (!this.canAct() || this.posY > 0.08) return false;
    this.velY = 12.2;
    this.isFallingFromHit = false;
    if (this.onJump) this.onJump(this.root.position);
    return true;
  }

  canAct() {
    return this.hp > 0 && !this.isStunned() && !this.activeMove && this.dashTimer <= 0;
  }

  startDash(dir) {
    if (this.hp <= 0) return false;
    if (this.isStunned() && this.evasiveCooldown <= 0) {
      this.stunTimer = 0; this.guardBrokenTimer = 0; this.knockdownTimer = 0; this.posY = 0; this.velY = 0; this.isFallingFromHit = false;
      this.invulnTimer = 0.45; this.evasiveCooldown = 6.0; this.dashTimer = 0.24;
      const d = dir.lengthSq() > 0.01 ? dir.clone().normalize() : this.getForward().negate();
      this.vel.x = d.x * 24; this.vel.z = d.z * 24;
      return 'EVASIVE';
    }
    if (!this.canAct() || this.dashCooldown > 0) return false;
    this.dashTimer = 0.22; this.dashCooldown = 1.05;
    const d = dir.lengthSq() > 0.01 ? dir.clone().normalize() : this.getForward();
    this.vel.x = d.x * 22; this.vel.z = d.z * 22;
    this.facingAngle = Math.atan2(d.x, d.z);
    return 'DASH';
  }

  startM1() {
    if (!this.canAct()) return false;
    const ms = getMoveset(this.characterId);
    const idx = this.comboStep % 4;
    this.comboStep = idx + 1;
    this.comboResetTimer = ms.m1.cooldownReset;
    const baseDmg = this.meta.dmg || ms.m1.baseDamage[idx];
    const isFinisher = this.comboStep === 4;
    this.activeMove = {
      type: 'M1',
      step: this.comboStep,
      elapsed: 0,
      duration: ms.m1.duration[idx],
      hitTime: ms.m1.hitTime,
      hitDone: false,
      damage: baseDmg * (this.awakened ? 1.35 : 1),
      range: this.meta.gradeLevel === 5 ? 4.2 : ms.m1.range,
      knockback: ms.m1.knockback[idx],
      stun: ms.m1.stun[idx],
      knockdown: isFinisher,
      selfStun: isFinisher ? ms.m1.selfStunFinisher : 0
    };
    const fwd = this.getForward();
    this.vel.x = fwd.x * ms.m1.lungeSpeed; this.vel.z = fwd.z * ms.m1.lungeSpeed;
    return true;
  }

  startSkill(slot) {
    if (slot === 3 && this.activeMove && this.activeMove.type === 'DIVERGENT_FIST' && this.activeMove.bfWindowOpen && !this.activeMove.bfTriggered) {
      this.activeMove.bfTriggered = true;
      return 'BLACK_FLASH_TRIGGERED';
    }
    if (!this.canAct() || this.cooldowns[slot] > 0) return false;

    const ms = getMoveset(this.characterId);
    if (slot === 1) {
      const s1 = ms.skills[1];
      this.cooldowns[1] = s1.cooldown;
      this.activeMove = {
        type: s1.type, elapsed: 0, duration: s1.duration,
        hitTimes: [...s1.hitTimes], hitsDone: 0,
        damage: (this.meta.dmg ? this.meta.dmg * s1.damageRatio : s1.fallbackDamage) * (this.awakened ? 1.3 : 1),
        range: this.meta.gradeLevel === 5 ? 4.8 : s1.range,
        lungeSpeed: s1.lungeSpeed
      };
    } else if (slot === 2) {
      const s2 = ms.skills[2];
      this.cooldowns[2] = s2.cooldown;
      this.activeMove = {
        type: s2.type, elapsed: 0, duration: s2.duration, hitTime: s2.hitTime, hitDone: false,
        damage: (this.meta.dmg ? this.meta.dmg * s2.damageRatio : s2.fallbackDamage) * (this.awakened ? 1.35 : 1),
        range: this.meta.gradeLevel === 5 ? 5.8 : s2.range, knockback: s2.knockback, guardBreak: s2.guardBreak
      };
      const fwd = this.getForward();
      this.vel.x = fwd.x * s2.lungeSpeed; this.vel.z = fwd.z * s2.lungeSpeed;
    } else if (slot === 3) {
      const s3 = ms.skills[3];
      this.cooldowns[3] = s3.cooldown;
      this.activeMove = {
        type: s3.type, elapsed: 0, duration: s3.duration,
        hitDone: false, bfWindowOpen: false, bfTriggered: false
      };
    } else if (slot === 4) {
      const s4 = ms.skills[4];
      this.cooldowns[4] = s4.cooldown;
      this.activeMove = { type: s4.type, elapsed: 0, duration: s4.duration, counterActive: true, countered: false };
    }
    return true;
  }

  activateUlt() {
    if (this.ult < 100 || this.awakened || this.hp <= 0) return false;
    this.awakened = true; this.awakenTimer = 14; this.ult = 0;
    this.hp = Math.min(this.maxHp, this.hp + 25);
    return true;
  }

  resetPose() {
    const r = this.rig;
    r.hips.position.y = 0.94; r.hips.rotation.set(0, 0, 0);
    r.torso.rotation.set(0, 0, 0); r.head.rotation.set(0, 0, 0);
    r.leftArm.shoulder.rotation.set(0, 0, 0); r.leftArm.elbow.rotation.set(0, 0, 0);
    r.rightArm.shoulder.rotation.set(0, 0, 0); r.rightArm.elbow.rotation.set(0, 0, 0);
    r.leftLeg.hip.rotation.set(0, 0, 0); r.leftLeg.knee.rotation.set(0, 0, 0);
    r.rightLeg.hip.rotation.set(0, 0, 0); r.rightLeg.knee.rotation.set(0, 0, 0);
    if (!this.characterId.startsWith('curse_')) {
      r.rightArm.ceGlow.material.opacity = 0;
      r.leftArm.ceGlow.material.opacity = 0;
    }
    r.stunHalo.visible = false;
    if (r.guardShield) r.guardShield.visible = false;
  }

  update(dt, moveInput, bounds, timeNow) {
    for (const k of [1, 2, 3, 4]) {
      if (this.cooldowns[k] > 0) this.cooldowns[k] = Math.max(0, this.cooldowns[k] - dt);
    }
    if (this.dashCooldown > 0) this.dashCooldown = Math.max(0, this.dashCooldown - dt);
    if (this.evasiveCooldown > 0) this.evasiveCooldown = Math.max(0, this.evasiveCooldown - dt);
    if (this.stunTimer > 0) this.stunTimer = Math.max(0, this.stunTimer - dt);
    if (this.guardBrokenTimer > 0) this.guardBrokenTimer = Math.max(0, this.guardBrokenTimer - dt);
    if (this.knockdownTimer > 0) this.knockdownTimer = Math.max(0, this.knockdownTimer - dt);
    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    if (this.dashTimer > 0) this.dashTimer = Math.max(0, this.dashTimer - dt);
    if (!this.blocking && this.guardMeter < 100) this.guardMeter = Math.min(100, this.guardMeter + dt * 18);

    if (this.comboResetTimer > 0) {
      this.comboResetTimer -= dt;
      if (this.comboResetTimer <= 0) this.comboStep = 0;
    }

    if (this.rig.auraShell && this.rig.auraShell.material.uniforms) {
      const u = this.rig.auraShell.material.uniforms;
      u.uTime.value = timeNow;
      if (this.hitFlashTimer > 0) {
        this.hitFlashTimer -= dt;
        u.uColor.value.setHex(0xffffff);
        u.uOpacity.value = 1.0;
      } else if (!this.characterId.startsWith('curse_')) {
        u.uColor.value.setHex(this.characterId === 'sukuna' ? 0xff1e42 : (this.characterId === 'gono' ? 0xa855f7 : 0x00f0ff));
        u.uOpacity.value = this.awakened ? 0.92 : (this.activeMove ? 0.45 : 0.0);
      }
    }

    // Continuous rising cursed-energy flame wisps for Awakened fighters & Grade 1/Special Grade Curses
    if (this.hp > 0 && (this.awakened || (this.meta.gradeLevel && this.meta.gradeLevel >= 4))) {
      this.wispTimer -= dt;
      if (this.wispTimer <= 0) {
        this.wispTimer = this.awakened ? 0.075 : 0.14;
        if (this.onAuraWisp) this.onAuraWisp(this);
      }
    }

    if (this.awakened) {
      this.awakenTimer -= dt;
      this.rig.auraRing.material.opacity = 0.7 + Math.sin(timeNow * 10) * 0.2;
      this.rig.auraRing.rotation.z += dt * 3;
      if (this.awakenTimer <= 0) { this.awakened = false; this.rig.auraRing.material.opacity = 0; }
    }

    if (this.canAct() && !this.blocking && moveInput.lengthSq() > 0.01) {
      const speed = this.meta.speed || (this.awakened ? 11.4 : 9.2);
      this.vel.x = THREE.MathUtils.lerp(this.vel.x, moveInput.x * speed, dt * 14);
      this.vel.z = THREE.MathUtils.lerp(this.vel.z, moveInput.z * speed, dt * 14);
      const targetAngle = Math.atan2(moveInput.x, moveInput.z);
      let diff = targetAngle - this.facingAngle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.facingAngle += diff * Math.min(1, dt * 15);
    } else if (this.dashTimer <= 0) {
      this.vel.x *= Math.pow(0.001, dt);
      this.vel.z *= Math.pow(0.001, dt);
    }

    this.root.position.x += this.vel.x * dt;
    this.root.position.z += this.vel.z * dt;
    this.root.rotation.y = this.facingAngle;

    // Emit 3D Dash Afterimages during dash
    if (this.dashTimer > 0) {
      this.dashGhostTimer -= dt;
      if (this.dashGhostTimer <= 0) {
        this.dashGhostTimer = 0.055;
        if (this.onDashGhost) this.onDashGhost(this);
      }
    }

    // JJS Jump & Ragdoll Gravity Physics
    if (this.posY > 0 || this.velY > 0) {
      this.velY -= 26 * dt;
      this.posY += this.velY * dt;
      if (this.posY <= 0) {
        this.posY = 0;
        if (this.isFallingFromHit && this.velY < -4.5) {
          this.velY = -this.velY * 0.34; // ragdoll bounce on impact
          if (this.onFallBounce) this.onFallBounce(this.root.position);
        } else {
          if (!this.isFallingFromHit && this.velY < -5.0 && this.onLand) {
            this.onLand(this.root.position);
          }
          this.velY = 0;
          this.isFallingFromHit = false;
        }
      }
    }
    this.root.position.y = this.posY;

    if (bounds.type === 'circle') {
      const dist = Math.hypot(this.root.position.x, this.root.position.z);
      if (dist > bounds.radius) {
        this.root.position.x = (this.root.position.x / dist) * bounds.radius;
        this.root.position.z = (this.root.position.z / dist) * bounds.radius;
      }
    } else if (bounds.type === 'box') {
      this.root.position.x = THREE.MathUtils.clamp(this.root.position.x, bounds.minX, bounds.maxX);
      this.root.position.z = THREE.MathUtils.clamp(this.root.position.z, bounds.minZ, bounds.maxZ);
    }

    this.resetPose();
    const r = this.rig;

    if (this.hp <= 0 || this.knockdownTimer > 0) {
      this.fallTumble = Math.min(1, this.fallTumble + dt * 7.5);
      const t = this.fallTumble;
      r.hips.position.y = THREE.MathUtils.lerp(0.94, 0.28, t);
      r.hips.rotation.x = -Math.PI / 2 * t;
      // Splayed JJS ragdoll limbs
      r.leftArm.shoulder.rotation.set(-0.4 * t, 0, 0.65 * t);
      r.rightArm.shoulder.rotation.set(-0.3 * t, 0, -0.75 * t);
      r.leftLeg.hip.rotation.set(0.2 * t, 0, 0.28 * t);
      r.rightLeg.hip.rotation.set(-0.15 * t, 0, -0.25 * t);
      if (this.knockdownTimer > 0 && this.hp > 0) {
        r.stunHalo.visible = true;
        r.stunHalo.rotation.y = timeNow * 6;
      }
      return;
    }

    if (this.guardBrokenTimer > 0 || this.stunTimer > 0) {
      const wobble = Math.sin(timeNow * 14) * 0.16;
      r.torso.rotation.x = this.guardBrokenTimer > 0 ? 0.25 : -0.32;
      r.torso.rotation.z = wobble; r.head.rotation.z = -wobble * 1.4;
      r.leftArm.shoulder.rotation.z = 0.45; r.rightArm.shoulder.rotation.z = -0.45;
      r.stunHalo.visible = true; r.stunHalo.rotation.y = timeNow * 7;
      return;
    }

    if (this.blocking) {
      r.hips.position.y = 0.88;
      r.leftArm.shoulder.rotation.set(-1.25, 0, -0.45); r.leftArm.elbow.rotation.x = -1.15;
      r.rightArm.shoulder.rotation.set(-1.25, 0, 0.45); r.rightArm.elbow.rotation.x = -1.15;
      if (r.guardShield) {
        r.guardShield.visible = true;
        const pulse = 1 + Math.sin(timeNow * 14) * 0.04;
        r.guardShield.scale.setScalar(pulse);
        const col = this.guardMeter > 60 ? 0x00f0ff : (this.guardMeter > 30 ? 0xffb800 : 0xff2a54);
        r.guardShield.material.color.setHex(col);
      }
      return;
    }

    if (this.activeMove) {
      const m = this.activeMove;
      if (m.type === 'DIVERGENT_FIST') {
        applyDivergentFistAnimation(r, m.elapsed, DIVERGENT_FIST_STATS, m.bfTriggered);
      } else if (m.type === 'M1' || m.type === 'CURSED_STRIKES') {
        const p = Math.sin((m.elapsed / m.duration) * Math.PI);
        const step = m.step || ((m.hitsDone % 4) + 1);
        if (step === 1) {
          r.torso.rotation.set(p * 0.18, p * 0.95, 0);
          r.rightArm.shoulder.rotation.set(-p * 1.65, 0, 0);
          r.leftArm.shoulder.rotation.set(p * 0.45, 0, -0.2);
          r.rightArm.ceGlow.material.opacity = p * 0.9;
        } else if (step === 2) {
          r.torso.rotation.set(p * 0.15, -p * 1.05, 0);
          r.leftArm.shoulder.rotation.set(-p * 1.45, p * 0.65, -p * 0.35);
          r.leftArm.elbow.rotation.x = -0.7;
          r.leftArm.ceGlow.material.opacity = p * 0.9;
        } else if (step === 3) {
          r.hips.position.y = 0.94 + p * 0.18;
          r.torso.rotation.set(-p * 0.2, p * 0.85, 0);
          r.rightArm.shoulder.rotation.set(-p * 2.15, 0, 0.2);
          r.rightArm.elbow.rotation.x = -0.95;
          r.rightArm.ceGlow.material.opacity = p * 1.0;
        } else {
          r.hips.position.y = 0.94 - p * 0.10;
          r.torso.rotation.set(p * 0.34, p * 1.3, 0);
          r.rightArm.shoulder.rotation.set(-p * 1.75, 0, -0.15);
          r.leftArm.shoulder.rotation.set(p * 0.75, 0, -0.35);
          r.rightArm.ceGlow.material.opacity = p * 1.0;
          r.rightArm.ceGlow.scale.setScalar(1 + p * 0.9);
        }
      } else if (m.type === 'CRUSHING_BLOW') {
        const p = m.elapsed / m.duration;
        r.hips.position.y = 0.94 + Math.sin(p * Math.PI) * 1.75;
        r.rightArm.shoulder.rotation.x = p < 0.55 ? -2.6 : -0.4;
        r.leftArm.shoulder.rotation.x = p < 0.55 ? -2.6 : -0.4;
        r.rightArm.ceGlow.material.opacity = 1.0;
      } else if (m.type === 'MANJI_KICK') {
        r.hips.position.y = 0.80; r.torso.rotation.x = 0.28;
        r.rightLeg.hip.rotation.x = m.countered ? -1.4 : 0.35;
      }
      return;
    }

    if (this.posY > 0.1) {
      const rising = this.velY > 0;
      r.torso.rotation.x = rising ? 0.18 : 0.28;
      r.leftLeg.hip.rotation.x = rising ? -0.65 : -0.35;
      r.leftLeg.knee.rotation.x = 0.95;
      r.rightLeg.hip.rotation.x = rising ? 0.35 : -0.55;
      r.rightLeg.knee.rotation.x = 0.75;
      r.leftArm.shoulder.rotation.set(-0.75, 0, -0.45);
      r.rightArm.shoulder.rotation.set(-0.75, 0, 0.45);
      return;
    }

    const speed = Math.hypot(this.vel.x, this.vel.z);
    if (speed > 0.6) {
      this.walkCycle += dt * speed * 1.55;
      const s = Math.sin(this.walkCycle);
      r.leftLeg.hip.rotation.x = s * 0.68; r.rightLeg.hip.rotation.x = -s * 0.68;
      r.leftLeg.knee.rotation.x = Math.max(0, -s * 0.55); r.rightLeg.knee.rotation.x = Math.max(0, s * 0.55);
      r.leftArm.shoulder.rotation.x = -s * 0.62; r.rightArm.shoulder.rotation.x = s * 0.62;
      r.leftArm.elbow.rotation.x = -0.45; r.rightArm.elbow.rotation.x = -0.45;
      r.torso.rotation.x = 0.14; r.hips.position.y = 0.94 + Math.abs(s) * 0.07;
    } else {
      const idle = Math.sin(timeNow * 3.0);
      r.hips.position.y = 0.94 + idle * 0.025;
      r.leftArm.shoulder.rotation.set(-0.35, 0, -0.14); r.leftArm.elbow.rotation.x = -0.65;
      r.rightArm.shoulder.rotation.set(-0.42, 0, 0.14); r.rightArm.elbow.rotation.x = -0.75;
    }
  }
}
