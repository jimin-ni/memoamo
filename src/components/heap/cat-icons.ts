// 꾸미기 DECORATE 판의 분류 아이콘 (room-editor.tsx 의 CatIcon). 열쇠는 큰 분류와 작은 분류의 key, "recent" 는 최근.
// 아이콘은 Pixelarticons 2.4.2 (Gerrit Halfmann, MIT) 의 SVG 경로를 그대로 옮겼다 (한 아이콘의 여러 path 는 하나로 이었다). viewBox 0 0 24 24.
// 욕실(bath)은 pixelarticons 에 없어 사용자가 준 같은 그림체의 아이콘(pixelarticons_bath.svg, viewBox 0 0 90 90)을 쓴다.
// 의자, 탁자, 러그, 쿠션도 pixelarticons 에 없어 가까운 것(sofa-sharp, frame, grid-3x3, card)을 쓴다.

/*
 * Pixelarticons
 *
 * MIT License
 *
 * Copyright (c) 2019 Gerrit Halfmann
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all
 * copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
 * SOFTWARE.
 */

export const PIXEL_ICONS: Record<string, string> = {
  // clock
  recent: "M6 2h12v2H6zM2 6h2v12H2zm18 0h2v12h-2zm-2-2h2v2h-2zM4 4h2v2H4zm2 18h12v-2H6zm12-2h2v-2h-2zM4 20h2v-2H4zm7-14h2v7h-2zm2 7h2v2h-2zm2 2h2v2h-2z",
  // sofa
  furniture: "M5 3h14v2H5zM3 5h2v3H3zM1 8h6v2H1zm0 2h2v7H1zm2 7h18v2H3zm18-7h2v7h-2zm-4-2h6v2h-6zm0 2h2v2h-2zM7 12h10v2H7zm-2-2h2v2H5zm6-5h2v7h-2zm8 0h2v3h-2zm0 14h2v2h-2zM3 19h2v2H3z",
  // fire
  kitchen: "M9 2h2v4H9zM7 6h2v2H7zM5 8h2v2H5zm8 2h2v2h-2zm2-2h2v2h-2zm2 2h2v2h-2zm2 2h2v6h-2zM3 10h2v8H3zm8-4h2v4h-2zm6 12h2v2h-2zM7 20h10v2H7zm-2-2h2v2H5zm4-2h6v4H9zM11 14h2v3h-2z",
  // tv
  electronics: "M4 3h16v2H4zM2 5h2v10H2zm2 10h16v2H4zM20 5h2v10h-2zM6 19h12v2H6zm3-2h2v2H9zm4 0h2v2h-2z",
  // lightbulb
  lighting: "M9 4h6v2H9zM7 6h2v2H7zm8 0h2v2h-2zm4-2h2v2h-2zm2-2h2v2h-2zM0 10h3v2H0zm21 0h3v2h-3zM3 4h2v2H3zM1 2h2v2H1zm6 12h2v2H7zm8 0h2v2h-2zM5 8h2v6H5zm12 0h2v6h-2zm-8 8h6v2H9zm0 4h6v2H9zm0-2h2v2H9zm4 0h2v2h-2zM11 0h2v3h-2z",
  // leaf
  plants: "M1 18h2v4H1zm2-2h2v2H3zm2-2h6v2H5zm6-2h2v2h-2zm-6 6h4v2H5zm4 2h4v2H9zm4-2h4v2h-4zm4-2h2v2h-2zm2-8h2v8h-2zm0-4h2v4h-2zm-2-2h2v2h-2zm-4 2h4v2h-4zM7 6h6v2H7zM5 8h2v2H5zm-2 2h2v4H3z",
  // shirt
  textiles: "M4 3h6v2H4zM2 3h2v8H2zm2 6h4v2H4zM6 9h2v10H6zm2 10h8v2H8zm8-10h2v10h-2zM16 9h4v2h-4zm4-6h2v8h-2zm-6 0h6v2h-6zm-4 2h4v2h-4z",
  // image
  memories: "M4 2h16v2H4zm0 18h16v2H4zM2 4h2v16H2zm18 0h2v16h-2zm-4 8h2v2h-2zm-2 2h2v2h-2zm4 0h2v2h-2zm-8 0h2v2h-2zm2 2h2v2h-2zm2 2h2v2h-2zM20 16h2v2h-2zM8 16h2v2H8zm-2 2h2v2H6zM8 6h2v2H8zM6 8h2v2H6zm2 2h2v2H8zm2-2h2v2h-2z",
  // sparkles
  decors: "M11 1h2v4h-2zm0 22h2v-4h-2zM9 5h2v4H9zm0 14h2v-4H9zm4-14h2v4h-2zm0 14h2v-4h-2zM5 9h4v2H5zm14 0h-4v2h4zM1 11h4v2H1zm22 0h-4v2h4zM5 13h4v2H5zm14 0h-4v2h4zm0-12h2v6h-2zM17 3h6v2h-6zM3 17h2v2H3zm-2 2h2v2H1zm2 2h2v2H3zm2-2h2v2H5z",
  // tree-pine
  seasonal: "M11 2h2v2h-2zM9 4h2v2H9zm4 0h2v2h-2zm2 2h2v2h-2zM7 6h2v2H7zm0 4h2v2H7zm-2 2h2v2H5zm2 2h2v2H7zm-2 2h2v2H5zm-2 2h18v2H3zM13 8h2v2h-2zm2 2h2v2h-2zM9 8h2v2H9zm8 4h2v2h-2zm-2 2h2v2h-2zm2 2h2v2h-2zm-6 4h2v2h-2z",
  // cake
  food: "M1 20h22v2H1zm2-8h2v8H3zm2-2h14v2H5zm14 2h2v8h-2zm-8-5h2v3h-2zM7 7h2v3H7zm8 0h2v3h-2zM7 3h2v2H7zm4 0h2v2h-2zm4 0h2v2h-2zM5 14h2v2H5zm2 2h4v2H7zm4-2h6v2h-6zm6 2h2v2h-2z",
  // bed
  beds: "M2 4h2v16H2zm18 6h2v10h-2zM2 16h20v2H2zm2-8h16v2H4zm2 2h2v6H6z",
  // frame
  tables: "M7 5h10V2h2v3h3v2h-3v10h3v2h-3v3h-2v-3H7v3H5v-3H2v-2h3V7H2V5h3V2h2v3Zm0 12h10V7H7v10Z",
  // sofa-sharp
  chairs: "M3 3h18v2H3zm0 2h2v3H3zM1 8h6v2H1zm0 2h2v7H1zm0 7h22v2H1zm20-7h2v7h-2zm-4-2h6v2h-6zm0 2h2v2h-2zM5 12h14v2H5zm0-2h2v2H5zm6-5h2v7h-2zm8 0h2v3h-2zm0 14h2v2h-2zM3 19h2v2H3z",
  // sofa
  sofas: "M5 3h14v2H5zM3 5h2v3H3zM1 8h6v2H1zm0 2h2v7H1zm2 7h18v2H3zm18-7h2v7h-2zm-4-2h6v2h-6zm0 2h2v2h-2zM7 12h10v2H7zm-2-2h2v2H5zm6-5h2v7h-2zm8 0h2v3h-2zm0 14h2v2h-2zM3 19h2v2H3z",
  // archive
  storage: "M3 2h18v2H3zm0 5h18v2H3zM1 4h2v3H1zm20 0h2v3h-2zm-2 5h2v11h-2zM3 9h2v11H3zm2 11h14v2H5zm4-9h6v2H9z",
  // monitor
  screens: "M4 2h16v2H4zm0 14h16v2H4zM2 4h2v12H2zm18 0h2v12h-2zm-9 14h2v2h-2zm-3 2h8v2H8z",
  // radio
  audio: "M11 9h2v2h-2zm0 4h2v2h-2zm-2-2h2v2H9zm4 0h2v2h-2zm6-2h-2v6h2zM5 9h2v6H5zm18-2h-2v10h2zM1 7h2v10H1zm16 0h-2v2h2zM7 7h2v2H7zm14-2h-2v2h2zM3 5h2v2H3zm14 10h-2v2h2zM7 15h2v2H7zm14 2h-2v2h2zM3 17h2v2H3z",
  // grid-3x3
  rugs: "M4 2h16v2H4zm0 18h16v2H4zM2 4h2v16H2zm18 0h2v16h-2zM4 8h16v2H4zm0 6h16v2H4zM8 4h2v16H8zm6 0h2v16h-2z",
  // card
  pillows: "M4 4h16v2H4zm0 14h16v2H4zM2 6h2v12H2zm18 0h2v12h-2z",
};

// 욕실 (viewBox 0 0 90 90)
export const BATH_ICON =
  "M30.7891 33.5205h4.87987v4.88h-4.87987zM7 28.6396h23.7893v4.88h-23.7893zM35.6719 38.4004h18.9095v4.88h-18.9095zM26.5156 60.3604h37.819v4.88h-37.819zM16.7578 48.1602h4.87987v7.32h-4.87987zM7 33.5205h4.87987v9.76h-4.87987zM59.46 28.6396h24.3993v4.88h-24.3993zM78.9795 33.5205h4.87987v9.76h-4.87987zM69.2246 14h9.75973v4.88h-9.75973zM74.1045 18.8799h4.87987v9.76h-4.87987zM11.8828 43.2803h4.87987v4.88h-4.87987zM21.6328 55.4795h4.87987v4.88h-4.87987zM69.2139 48.1602h4.87987v7.32h-4.87987zM74.1045 43.2803h4.87987v4.88h-4.87987zM64.3311 55.4795h4.87987v4.88h-4.87987zM21.6328 70.1201h4.87987v4.88h-4.87987zM26.5156 65.2402h4.87987v4.88h-4.87987zM59.4609 65.2402h4.87987v4.88h-4.87987zM64.3359 70.1201h4.87987v4.88h-4.87987zM64.3359 18.8799h4.87987v4.88h-4.87987zM54.5781 33.5205h4.87987v4.88h-4.87987z";
