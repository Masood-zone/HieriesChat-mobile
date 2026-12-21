import Link from "next/link";

export default function LandingPage() {
  return (
    <main className="min-h-[884px] w-full max-w-[390px] mx-auto flex flex-col justify-between px-page-margin pt-14 pb-8">
      <header className="flex-1 flex flex-col items-center justify-center text-center pt-6 pb-8">
        <div
          className="mb-5 flex items-center justify-center"
          aria-hidden="true"
        >
          <svg
            width="72"
            height="72"
            viewBox="0 0 72 72"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path
              d="M36 6C36.6 10.6 38.4 12.4 43 13C38.4 13.6 36.6 15.4 36 20C35.4 15.4 33.6 13.6 29 13C33.6 12.4 35.4 10.6 36 6Z"
              fill="#B8963E"
            ></path>
            <path
              d="M27.5 18.5C22.2 19.6 18.8 23.2 21.4 27.6C22.4 29.2 24.4 29.7 25.8 28.6C27.0 27.7 26.8 26.0 25.9 24.9C24.8 23.6 25.8 22.0 28.2 21.4C29.6 21.0 30.2 19.8 29.7 18.9C29.3 18.3 28.4 18.3 27.5 18.5Z"
              fill="#B8963E"
            ></path>
            <path
              d="M44.5 18.5C49.8 19.6 53.2 23.2 50.6 27.6C49.6 29.2 47.6 29.7 46.2 28.6C45.0 27.7 45.2 26.0 46.1 24.9C47.2 23.6 46.2 22.0 43.8 21.4C42.4 21.0 41.8 19.8 42.3 18.9C42.7 18.3 43.6 18.3 44.5 18.5Z"
              fill="#B8963E"
            ></path>
            <rect
              x="20"
              y="31"
              width="9"
              height="33"
              rx="3.5"
              fill="#14213D"
            ></rect>
            <rect
              x="43"
              y="31"
              width="9"
              height="33"
              rx="3.5"
              fill="#14213D"
            ></rect>
            <rect
              x="26"
              y="43.5"
              width="20"
              height="8"
              rx="1.5"
              fill="#14213D"
            ></rect>
          </svg>
        </div>
        <h1 className="font-headline text-headline-lg text-ink mb-3">
          Hieries<span className="text-gold-text">Chat</span>
        </h1>
        <p className="font-body text-body-lg text-muted text-pretty max-w-[300px]">
          Chat with powerful models. Search the web. Research anything.
        </p>
      </header>

      <section className="flex flex-col gap-gutter-lg pb-2">
        <Link
          href="/login"
          className="w-full inline-flex items-center justify-center min-h-[48px] px-6 rounded-md bg-primary text-on-primary font-label text-label-lg transition-colors hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
        >
          Get started
        </Link>

        <div className="flex flex-col items-center text-center gap-gutter-xs">
          <a
            href="https://build.nvidia.com"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center min-h-[44px] px-3 font-label text-label-md text-gold-text hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold rounded-sm"
          >
            Get a free key at build.nvidia.com
          </a>
        </div>
      </section>
    </main>
  );
}
