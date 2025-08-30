import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  webpack: (config, { isServer }) => {
    // Enable async WebAssembly in webpack experiments
    config.experiments = { ...config.experiments, asyncWebAssembly: true };
    if (!isServer) {
      // 为浏览器环境添加 Buffer polyfill
      config.resolve.fallback = {
        ...config.resolve.fallback,
        buffer: require.resolve('buffer'),
      };
      
      // 添加 Buffer 到全局变量
      config.plugins.push(
        new (require('webpack')).ProvidePlugin({
          Buffer: ['buffer', 'Buffer'],
        })
      );
    }
    return config;
  },
};

export default nextConfig;
