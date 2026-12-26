export function applyDivergentFistAnimation(rig, elapsed, stats, isBlackFlash = false) {
  const { windupDuration, strikeDuration, recoveryDuration } = stats;
  const tWind = windupDuration;
  const tStrike = tWind + strikeDuration;
  const tEnd = tStrike + recoveryDuration;

  if (elapsed < tWind) {
    const p = elapsed / tWind;
    rig.hips.position.y = 0.94 - p * 0.14;
    rig.torso.rotation.y = -p * 0.85;
    rig.torso.rotation.x = p * 0.22;
    rig.rightArm.shoulder.rotation.x = p * 0.72;
    rig.rightArm.shoulder.rotation.z = -p * 0.30;
    rig.rightArm.elbow.rotation.x = -p * 1.35;
    rig.leftArm.shoulder.rotation.x = -p * 1.05;
    rig.leftArm.elbow.rotation.x = -p * 0.55;
    rig.rightArm.ceGlow.material.opacity = 0.4 + p * 0.6;
    rig.rightArm.ceGlow.scale.setScalar(0.85 + p * 0.9);
  } else if (elapsed < tStrike) {
    const p = (elapsed - tWind) / strikeDuration;
    const snap = 1 - Math.pow(1 - p, 3);
    rig.hips.position.y = 0.80 + snap * 0.14;
    rig.torso.rotation.y = -0.85 + snap * 1.75;
    rig.torso.rotation.x = 0.22 + snap * 0.15;
    rig.rightArm.shoulder.rotation.x = 0.72 - snap * 2.30;
    rig.rightArm.elbow.rotation.x = -1.35 + snap * 1.30;
    rig.leftArm.shoulder.rotation.x = -1.05 + snap * 1.45;
    rig.rightArm.ceGlow.material.color.setHex(isBlackFlash ? 0xff003c : 0x00f0ff);
    rig.rightArm.ceGlow.material.opacity = 1.0;
    rig.rightArm.ceGlow.scale.setScalar(isBlackFlash ? 2.6 : 1.85);
  } else {
    const p = Math.min(1, (elapsed - tStrike) / Math.max(0.01, tEnd - tStrike));
    const inv = 1 - p;
    rig.hips.position.y = 0.94 - inv * 0.04;
    rig.torso.rotation.y = inv * 0.90;
    rig.torso.rotation.x = inv * 0.37;
    rig.rightArm.shoulder.rotation.x = -inv * 1.58;
    rig.rightArm.elbow.rotation.x = -0.05 - p * 0.30;
    rig.rightArm.ceGlow.material.opacity = inv * 0.85;
  }
}
