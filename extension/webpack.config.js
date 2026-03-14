const path = require('path');
const CopyPlugin = require('copy-webpack-plugin');

module.exports = {
  entry: {
    background: './src/background/index.ts',
    content: './src/content/index.ts',
    popup: './src/popup/index.ts',
    options: './src/options/index.ts'
  },
  module: {
    rules: [
      {
        test: /\.tsx?$/,
        use: 'ts-loader',
        exclude: /node_modules/
      },
      {
        test: /\.css$/,
        use: ['style-loader', 'css-loader']
      }
    ]
  },
  resolve: {
    extensions: ['.tsx', '.ts', '.js']
  },
  output: {
    filename: '[name].js',
    path: path.resolve(__dirname, 'dist'),
    clean: true
  },
  // CRITICAL: Don't use 'eval' devtool - it violates CSP
  // Use 'source-map' instead (or false for no source maps)
  devtool: 'source-map',
  
  plugins: [
    new CopyPlugin({
      patterns: [
        { from: 'manifest.json', to: 'manifest.json' },
        { from: 'src/popup/index.html', to: 'popup.html' },
        { from: 'src/options/index.html', to: 'options.html' },
        { from: 'src/content/styles/overlay.css', to: 'content.css' },
        { from: 'src/assets', to: 'assets', noErrorOnMissing: true },
        { from: 'src/assets/icons', to: 'icons', noErrorOnMissing: true }
      ],
    }),
  ],
  mode: 'development'
};