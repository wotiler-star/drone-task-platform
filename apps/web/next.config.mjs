/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // 共享包以 TS 源码分发，由 Next 直接转译，免去额外构建步骤
  transpilePackages: ['@drone/shared'],
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: '**' },
    ],
  },
};

export default nextConfig;
