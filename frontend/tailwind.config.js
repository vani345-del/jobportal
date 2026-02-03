export default {
    content: [
        "./index.html",
        "./src/**/*.{js,ts,jsx,tsx}",
    ],
    theme: {
        extend: {
            colors: {
                background: '#F3F1E4', // Extracted Beige
                primary: '#0F1729',    // Extracted Dark Navy
                secondary: '#65758B',  // Extracted Slate Gray
                accent: '#2463EB',     // Found blue in some buttons (rgb(36,99,235))
            },
            fontFamily: {
                sans: ['"Plus Jakarta Sans"', 'sans-serif'],
            },
            animation: {
                'bounce-slow': 'bounce 3s infinite',
                'slide-in-top': 'slideInFromTop 0.8s ease-out forwards',
                'scale-in-small': 'scaleInFromSmall 0.9s ease-out forwards',
                'slide-in-left-grow': 'slideInFromLeftGrow 1s ease-out forwards',
                'slide-notifications-left': 'slideInNotificationsFromLeft 1s ease-out forwards',
            },
            keyframes: {
                slideInFromTop: {
                    '0%': { opacity: '0', transform: 'translateY(-60px)' },
                    '100%': { opacity: '1', transform: 'translateY(0)' },
                },
                scaleInFromSmall: {
                    '0%': { opacity: '0', transform: 'scale(0)' },
                    '100%': { opacity: '0.8', transform: 'scale(1)' },
                },
                slideInFromLeftGrow: {
                    '0%': { opacity: '0', transform: 'translateX(-80px) scale(0.5)' },
                    '100%': { opacity: '0.9', transform: 'translateX(0) scale(1)' },
                },
                slideInNotificationsFromLeft: {
                    '0%': { opacity: '0', transform: 'translateX(-200px)' },
                    '100%': { opacity: '1', transform: 'translateX(0)' },
                },
            },
        },
    },
    plugins: [],
}
