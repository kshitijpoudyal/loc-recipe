import type { NextConfig } from "next";

// Only these hosts go through the image optimizer (see src/app/utils/imageUtils.ts).
const nextConfig: NextConfig = {
    images: {
        remotePatterns: [
            {protocol: 'https', hostname: 'lh3.googleusercontent.com'},
        ],
    },
    // Serve Firebase's sign-in helper from this domain (see firebaseConfig.ts).
    async rewrites() {
        return [
            {source: '/__/auth/:path*', destination: 'https://loc-recipe.firebaseapp.com/__/auth/:path*'},
            {source: '/__/firebase/:path*', destination: 'https://loc-recipe.firebaseapp.com/__/firebase/:path*'},
        ];
    },
};

export default nextConfig;
