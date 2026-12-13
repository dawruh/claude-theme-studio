// Палитры тем: цвета интерфейса для makeColors.
// Каждая тема — один режим (тёмный или светлый), под свою живую сцену.

export const PALETTES = {
  aurora: {
    label: 'Северное сияние',
    only: 'dark',
    roles: { accent: '#34d399', danger: '#f87171', success: '#4ade80', warning: '#fbbf24', pro: '#a78bfa' },
    dark: {
      gray: {
        anchors: {
          'surface-0': '#07121c',
          'surface-1': '#0b1924',
          'surface-2': '#0f202d',
          'surface-3': '#132735',
          'text-primary': '#e6fbf4',
          'text-secondary': '#b5d6cd',
          'text-muted': '#8fb3aa',
        },
      },
    },
  },
  synthwave: {
    label: 'Неон 80-х',
    only: 'dark',
    roles: { accent: '#ff4fd8', danger: '#ff5c7a', success: '#3ef0b4', warning: '#ffc14d', pro: '#8b7bff' },
    dark: {
      gray: {
        anchors: {
          'surface-0': '#120a24',
          'surface-1': '#170e2e',
          'surface-2': '#1c1236',
          'surface-3': '#21163d',
          'text-primary': '#fbeaff',
          'text-secondary': '#d9c3ea',
          'text-muted': '#b39cc8',
        },
      },
    },
  },
  ocean: {
    label: 'Глубина океана',
    only: 'dark',
    roles: { accent: '#38bdf8', danger: '#fb7185', success: '#2dd4bf', warning: '#fcd34d', pro: '#818cf8' },
    dark: {
      gray: {
        anchors: {
          'surface-0': '#041522',
          'surface-1': '#071c2c',
          'surface-2': '#0a2335',
          'surface-3': '#0d293d',
          'text-primary': '#e3f4ff',
          'text-secondary': '#b0d0e4',
          'text-muted': '#8cafc6',
        },
      },
    },
  },
  cosmos: {
    label: 'Космос',
    only: 'dark',
    roles: { accent: '#a78bfa', danger: '#f87171', success: '#6ee7b7', warning: '#fcd34d', pro: '#f0abfc' },
    dark: {
      gray: {
        anchors: {
          'surface-0': '#08070f',
          'surface-1': '#0e0c18',
          'surface-2': '#13111f',
          'surface-3': '#181526',
          'text-primary': '#eeeaff',
          'text-secondary': '#c6c0e0',
          'text-muted': '#a39cc0',
        },
      },
    },
  },
  sakura: {
    label: 'Сакура',
    only: 'light',
    roles: { accent: '#d6457a', danger: '#c0392b', success: '#3f8f4f', warning: '#b7791f', pro: '#8e5cc4' },
    light: {
      gray: {
        anchors: {
          'surface-0': '#f7e9ec',
          'surface-1': '#faeff1',
          'surface-2': '#fdf6f7',
          'surface-3': '#fdf6f7',
          'text-primary': '#33202a',
          'text-secondary': '#5c4450',
          'text-muted': '#755d69',
        },
      },
    },
  },
  magic: {
    label: 'Волшебница',
    only: 'dark',
    roles: { accent: '#ff8fc2', danger: '#ff6b81', success: '#7ee0b5', warning: '#ffd36b', pro: '#b99cff' },
    dark: {
      gray: {
        anchors: {
          'surface-0': '#140b24',
          'surface-1': '#1a0f2e',
          'surface-2': '#201336',
          'surface-3': '#25173d',
          'text-primary': '#fff0fa',
          'text-secondary': '#e0c8e8',
          'text-muted': '#bea6cc',
        },
      },
    },
  },
}
