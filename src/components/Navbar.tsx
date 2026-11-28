export function Navbar() {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
        <a
          href="#home"
          className="urdu-ui whitespace-nowrap shrink-0 text-base font-bold text-[#092c55] transition-colors hover:text-[#1256a5] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1256a5] sm:text-lg"
        >
          رانا راحیل فوٹو سٹیٹ
        </a>

        <nav
          aria-label="بنیادی نیویگیشن"
          className="hidden items-center gap-6 text-sm font-medium text-slate-600 lg:flex"
        >
          <a
            href="#home"
            className="urdu-ui whitespace-nowrap shrink-0 underline-offset-8 transition-colors hover:text-[#092c55] hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1256a5]"
          >
            ہوم
          </a>
          <a
            href="#services"
            className="urdu-ui whitespace-nowrap shrink-0 underline-offset-8 transition-colors hover:text-[#092c55] hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1256a5]"
          >
            ہماری سہولیات
          </a>
          <a
            href="#order"
            className="urdu-ui whitespace-nowrap shrink-0 underline-offset-8 transition-colors hover:text-[#092c55] hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1256a5]"
          >
            آن لائن آرڈر
          </a>
          <a
            href="#portal"
            className="urdu-ui whitespace-nowrap shrink-0 underline-offset-8 transition-colors hover:text-[#092c55] hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1256a5]"
          >
            آرڈر ٹریکنگ و پورٹل
          </a>
          <a
            href="#contact"
            className="urdu-ui whitespace-nowrap shrink-0 underline-offset-8 transition-colors hover:text-[#092c55] hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1256a5]"
          >
            رابطہ
          </a>
        </nav>

        <div className="shrink-0">
          <a
            href="#order"
            className="urdu-ui inline-flex min-h-[42px] items-center justify-center whitespace-nowrap shrink-0 rounded-lg bg-[#092c55] px-5 py-2 text-sm font-semibold text-white transition-colors duration-150 hover:bg-[#1256a5] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1256a5]"
          >
            آرڈر دیں
          </a>
        </div>
      </div>
    </header>
  );
}
