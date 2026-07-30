/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // 共享包已预编译为 CommonJS（packages/shared/dist），Next 仍按需转译；部署前需先构建共享包（npm run build 经 turbo 会先构建 @drone/shared）
  transpilePackages: ['@drone/shared'],
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: '**' },
    ],
  },
};

export default nextConfig;
