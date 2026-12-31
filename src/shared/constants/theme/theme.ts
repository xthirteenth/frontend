import { createTheme } from '@mantine/core'

import { variantColorResolver } from './colors-resolver'
import components from './overrides'

export const theme = createTheme({
    variantColorResolver,
    components,
    cursorType: 'pointer',
    fontFamily:
        'Montserrat, Vazirmatn, Apple Color Emoji, Noto Sans SC, Twemoji Country Flags, sans-serif',
    fontFamilyMonospace: 'Fira Mono, monospace',
    breakpoints: {
        xs: '30em',
        sm: '40em',
        md: '48em',
        lg: '64em',
        xl: '80em',
        '2xl': '96em',
        '3xl': '120em',
        '4xl': '160em'
    },

    scale: 1,
    fontSmoothing: true,
    focusRing: 'auto',
    white: '#F1EFE9',
    black: '#080808',
    colors: {
        dark: [
            '#F1EFE9',
            '#D6D4CF',
            '#A3A3A3',
            '#858585',
            '#4A4A4A',
            '#303030',
            '#242424',
            '#191919',
            '#080808',
            '#050505'
        ],
        cyan: [
            '#F1EFE9',
            '#E5E3DE',
            '#D1D0CB',
            '#BDBCB8',
            '#A3A3A3',
            '#858585',
            '#676767',
            '#494949',
            '#303030',
            '#191919'
        ],
        'shaded-gray': [
            '#f5f5f5',
            '#e8e8e8',
            '#d4d4d4',
            '#c0c0c0',
            '#a8a8a8',
            '#a0a0a0',
            '#808080',
            '#686868',
            '#505050',
            '#383838'
        ]
    },
    primaryShade: { light: 8, dark: 2 },
    primaryColor: 'cyan',
    autoContrast: true,
    luminanceThreshold: 0.3,
    headings: {
        fontWeight: '600'
    },
    defaultRadius: 'md'
})
