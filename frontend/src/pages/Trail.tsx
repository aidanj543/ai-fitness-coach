function Forest({ y, scale, color }: { y: number; scale: number; color: string }) {
  return <g fill={color}>
    {Array.from({length: 100}, (_, i) => {
      const x = i * 8
      const height = scale * (0.24 + (i * 73 % 101) / 125) * (1 + Math.max(0, x - 580) / 90)
      return <path key={i} transform={`translate(${x} ${y - Math.max(0,x-530)*.25 + Math.sin(i/9)*16}) scale(${height})`}
        d="M0 -100L-10 -67 -6 -69 -16 -44 -10 -47 -22 -18 -15 -20 -25 0H25L15 -20 22 -18 10 -47 16 -44 6 -69 10 -67Z"/>
    })}
  </g>
}

export default function Trail() {
  return <svg className="trail" viewBox="0 0 760 500" aria-hidden="true">
    <defs>
      <linearGradient id="sky" x2="0" y2="1">
        <stop stopColor="#7644d4"/><stop offset="1" stopColor="#f5b7ec"/>
      </linearGradient>
      <linearGradient id="fade">
        <stop stopColor="#21133e"/><stop offset=".38" stopColor="#21133e" stopOpacity="0"/>
      </linearGradient>
    </defs>
    <path fill="url(#sky)" d="M0 0H760V500H0Z"/>
    <circle cx="473" cy="190" r="142" fill="#ffdeee"/>
    <path fill="#f4dafa" d="M116 142l98-6q20-22 51-10 37-39 81 3l75 5zM544 96l81-7q26-26 52-12 28-29 83-20v39z"/>
    <path fill="#cf98e1" d="M0 294L218 189 251 201 313 161 336 179 356 172 452 235 641 144 760 207V500H0Z"/>
    <path fill="#a77ad0" d="M110 329L258 243 306 236 372 207 459 259 554 222 601 190 618 195 705 122 760 167V500H0Z"/>
    <path fill="#7452a6" d="M0 294L190 269 230 254 260 264 300 252 408 294 488 278 570 237 625 227 760 167V500H0Z"/>
    <Forest y={337} scale={.46} color="#513785"/>
    <path fill="#513785" d="M0 320Q230 300 360 336T760 237V500H0Z"/>
    <Forest y={399} scale={.86} color="#30205b"/>
    <path fill="#30205b" d="M0 388Q190 331 393 383T760 279V500H0Z"/>
    <path fill="#170e34" d="M0 475Q305 410 509 396L760 340V500H0Z"/>
    <path fill="#cb98ff" d="M110 500Q182 454 394 435T607 398Q636 385 503 385L428 386Q600 394 511 403T216 435L0 465V500Z"/>
    <path fill="#f8daff" d="M0 470Q91 449 309 429T509 411Q264 426 0 452Z"/>
    <g fill="#20143f" transform="translate(34 -5)">
      {/* Trailing leg and shoe */}
      <path d="M388 256Q368 281 360 314L286 321 278 337Q330 348 380 339L419 286Z"/>
      <path d="M289 318L274 310Q269 309 267 317L255 357Q260 369 270 354L286 335Z"/>
      <path fill="#e2baff" d="M272 310L253 357 258 361 277 311Z"/>
      {/* Leading leg */}
      <path d="M407 241Q446 249 483 284Q492 292 484 307L451 389 434 386Q434 348 450 307L394 288Q375 272 390 249Z"/>
      <path d="M434 380L453 384Q456 395 482 399L484 406H428Z"/>
      <path fill="#e1afff" d="M428 404H485V409H427Z"/>
      <path fill="#504375" d="M389 274L459 303 441 364 450 307 395 288Z"/>
      {/* Hair and profile */}
      <path d="M431 139Q403 142 396 116T350 116Q377 111 379 133T418 149Z"/>
      <path fill="#a34528" d="M433 134L466 123 471 140 477 149 471 151 468 164 453 163 444 185 421 166Z"/>
      <path d="M445 154Q425 148 420 134Q415 108 443 105Q469 103 472 126L458 130 454 144 449 137Q441 134 445 145L450 151Z"/>
      <path fill="#e0baff" d="M419 126L421 119 425 120 424 128Z"/>
      <path fill="#a34528" d="M425 182L399 168 356 188 345 249 356 265 366 257 363 246 376 202Z"/>
      <path fill="#c294ff" d="M426 157Q398 164 389 194L387 215 372 248 426 259 438 220Q460 204 449 185L445 173Z"/>
      <path fill="#6833b1" d="M387 218L413 185 417 206 396 223 425 229 386 226Z"/>
      <path fill="#ba502b" d="M435 181Q419 174 417 194L453 234Q461 240 471 230L509 194 518 190 523 175 512 170 503 178 500 185 463 210Z"/>
      <path fill="#ffb783" d="M425 177Q435 174 442 184L463 208 500 185 462 214 436 183Z"/>
      <path d="M489 191L500 203 505 198 495 187Z"/>
    </g>
    <path fill="url(#fade)" d="M0 0H760V500H0Z"/>
  </svg>
}
