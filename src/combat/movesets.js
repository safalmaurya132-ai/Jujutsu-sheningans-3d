import { DIVERGENT_FIST_STATS } from '../characters/yuji/divergent_fist_stats.js';

export const MOVESETS = {
  yuji: {
    id: 'yuji',
    labels: ['Cursed Strikes', 'Crushing Blow', 'Divergent Fist', 'Manji Kick'],
    m1: {
      cooldownReset: 0.9,
      baseDamage: [6, 6, 6, 10],
      duration: [0.27, 0.27, 0.27, 0.42],
      hitTime: 0.10,
      range: 3.1,
      lungeSpeed: 7.5,
      knockback: [3.5, 3.5, 3.5, 15],
      stun: [0.38, 0.38, 0.38, 0.65],
      selfStunFinisher: 0.45
    },
    skills: {
      1: {
        type: 'CURSED_STRIKES',
        cooldown: 5.5,
        duration: 0.62,
        hitTimes: [0.12, 0.28, 0.44],
        damageRatio: 0.75,
        fallbackDamage: 7,
        range: 3.4,
        lungeSpeed: 10
      },
      2: {
        type: 'CRUSHING_BLOW',
        cooldown: 7.0,
        duration: 0.58,
        hitTime: 0.34,
        damageRatio: 1.4,
        fallbackDamage: 18,
        range: 4.1,
        knockback: 16,
        guardBreak: true,
        lungeSpeed: 14
      },
      3: {
        type: 'DIVERGENT_FIST',
        cooldown: DIVERGENT_FIST_STATS.cooldown,
        duration:
          DIVERGENT_FIST_STATS.windupDuration +
          DIVERGENT_FIST_STATS.strikeDuration +
          DIVERGENT_FIST_STATS.recoveryDuration
      },
      4: {
        type: 'MANJI_KICK',
        cooldown: 8.0,
        duration: 0.65,
        counterDamage: 16,
        counterKnockback: 15,
        counterStun: 0.9
      }
    }
  },

  sukuna: {
    id: 'sukuna',
    labels: ['Dismantle', 'Fuga (Flame)', 'Cleave', 'Shrine Counter'],
    m1: {
      cooldownReset: 0.85,
      baseDamage: [7, 7, 8, 13],
      duration: [0.24, 0.24, 0.26, 0.38],
      hitTime: 0.09,
      range: 3.6,
      lungeSpeed: 8.8,
      knockback: [4.2, 4.2, 5.0, 17],
      stun: [0.42, 0.42, 0.48, 0.72],
      selfStunFinisher: 0.38
    },
    skills: {
      1: {
        type: 'CURSED_STRIKES',
        cooldown: 5.0,
        duration: 0.54,
        hitTimes: [0.09, 0.22, 0.36],
        damageRatio: 0.9,
        fallbackDamage: 9,
        range: 4.8,
        lungeSpeed: 11.5
      },
      2: {
        type: 'CRUSHING_BLOW',
        cooldown: 7.5,
        duration: 0.64,
        hitTime: 0.36,
        damageRatio: 1.65,
        fallbackDamage: 24,
        range: 5.6,
        knockback: 19,
        guardBreak: true,
        lungeSpeed: 12
      },
      3: {
        type: 'DIVERGENT_FIST',
        cooldown: 5.8,
        duration:
          DIVERGENT_FIST_STATS.windupDuration +
          DIVERGENT_FIST_STATS.strikeDuration +
          DIVERGENT_FIST_STATS.recoveryDuration
      },
      4: {
        type: 'MANJI_KICK',
        cooldown: 7.5,
        duration: 0.62,
        counterDamage: 20,
        counterKnockback: 17,
        counterStun: 0.95
      }
    }
  },

  gono: {
    id: 'gono',
    labels: ['Limitless Rush', 'Void Burst', 'Black Flash', 'Infinity Guard'],
    m1: {
      cooldownReset: 0.95,
      baseDamage: [6.5, 6.5, 7.5, 12],
      duration: [0.25, 0.25, 0.26, 0.40],
      hitTime: 0.09,
      range: 3.9,
      lungeSpeed: 11.5,
      knockback: [4.8, 4.8, 6.0, 18],
      stun: [0.44, 0.44, 0.52, 0.75],
      selfStunFinisher: 0.32
    },
    skills: {
      1: {
        // Warp-step Limitless Rush with extended reach
        type: 'CURSED_STRIKES',
        cooldown: 4.8,
        duration: 0.52,
        hitTimes: [0.10, 0.24, 0.38],
        damageRatio: 0.85,
        fallbackDamage: 8.5,
        range: 5.5,
        lungeSpeed: 16.5
      },
      2: {
        // Void Burst singularity shockwave
        type: 'CRUSHING_BLOW',
        cooldown: 6.8,
        duration: 0.56,
        hitTime: 0.30,
        damageRatio: 1.55,
        fallbackDamage: 22,
        range: 6.2,
        knockback: 20,
        guardBreak: true,
        lungeSpeed: 15
      },
      3: {
        type: 'DIVERGENT_FIST',
        cooldown: 5.4,
        duration:
          DIVERGENT_FIST_STATS.windupDuration +
          DIVERGENT_FIST_STATS.strikeDuration +
          DIVERGENT_FIST_STATS.recoveryDuration
      },
      4: {
        type: 'MANJI_KICK',
        cooldown: 7.0,
        duration: 0.68,
        counterDamage: 19,
        counterKnockback: 18,
        counterStun: 1.0
      }
    }
  }
};

export function getMoveset(characterId) {
  return MOVESETS[characterId] || MOVESETS.yuji;
}
