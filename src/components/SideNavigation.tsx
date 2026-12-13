import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { FocusScope } from '@radix-ui/react-focus-scope';
import { DismissableLayer } from '@radix-ui/react-dismissable-layer';
import { hideOthers } from 'aria-hidden';
import { useIsMobile } from '@/hooks/use-mobile';

const MOBILE_MENU_ID = 'mobile-navigation-menu';

const SideNavigation = () => {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const location = useLocation();
  const isMobile = useIsMobile();
  const isMobileMenuOpen = isMenuOpen && isMobile;
  const [mobileMenuEl, setMobileMenuEl] = useState<HTMLDivElement | null>(null);
  // Set when a menu link leads to another page: focus then moves on with the new page
  // instead of returning to the hamburger button.
  const navigatingRef = useRef(false);

  // While the mobile menu is open it is the only active window for assistive tech.
  useEffect(() => {
    if (!mobileMenuEl) return;
    return hideOthers(mobileMenuEl);
  }, [mobileMenuEl]);

  return (
    <>
      {/* Desktop Navigation */}
      <div 
        className={`hidden md:block fixed right-0 top-0 h-screen bg-primary transition-all duration-300 ease-in-out z-50 ${
          isMenuOpen ? 'w-80' : 'w-20'
        }`}
        onMouseEnter={() => setIsMenuOpen(true)}
        onMouseLeave={() => setIsMenuOpen(false)}
      >
        <div className="flex flex-col h-full py-8 bg-[#11150d]">
          {/* Hamburger / X Icon */}
          <div className="flex justify-center mb-12">
            <button 
              onClick={() => setIsMenuOpen(!isMenuOpen)}
              className="flex flex-col gap-1.5 cursor-pointer relative w-8 h-6 bg-transparent border-none"
              aria-label={isMenuOpen ? 'סגור תפריט' : 'פתח תפריט'}
            >
              <div className={`absolute w-8 h-0.5 bg-white transition-all duration-300 ${
                isMenuOpen ? 'top-1/2 -translate-y-1/2 rotate-45' : 'top-0'
              }`}></div>
              <div className={`absolute top-1/2 -translate-y-1/2 w-8 h-0.5 bg-white transition-all duration-300 ${
                isMenuOpen ? 'opacity-0' : 'opacity-100'
              }`}></div>
              <div className={`absolute w-8 h-0.5 bg-white transition-all duration-300 ${
                isMenuOpen ? 'top-1/2 -translate-y-1/2 -rotate-45' : 'bottom-0'
              }`}></div>
            </button>
          </div>

          {/* Navigation Items */}
          <nav className="flex-1 flex flex-col items-start justify-end gap-10 px-8 pb-32 bg-[#11150d]">
            {[
              { num: '01', label: 'בית', href: '/' },
              { num: '02', label: 'אודות', href: '/about' },
              { num: '03', label: 'קטלוג', href: '/catalog' },
              { num: '04', label: 'צור קשר', href: '/contact' }
            ].map((item) => (
              <Link
                key={item.num}
                to={item.href}
                className="flex items-center gap-4 cursor-pointer"
                onClick={() => {
                  setIsMenuOpen(false);
                  setTimeout(() => window.scrollTo({ top: 0, behavior: 'instant' }), 0);
                }}
              >
                {/* Collapsed State - Number and Dot */}
                <div className={`flex flex-col items-center gap-2 transition-opacity duration-300 w-full ${
                  isMenuOpen ? 'opacity-0 absolute' : 'opacity-100'
                }`}>
                  <span className="font-ploni-aaa font-light text-white text-xl whitespace-nowrap">
                    {item.num}
                  </span>
                  <div className="w-2 h-2 rounded-full bg-[#89a86c]"></div>
                </div>

                {/* Expanded State - Full Menu */}
                <div className={`flex items-center gap-4 transition-opacity duration-300 ${
                  isMenuOpen ? 'opacity-100' : 'opacity-0 absolute'
                }`}>
                  <span className="font-ploni-aaa font-light text-white text-xl min-w-[3rem]">
                    {item.num}
                  </span>
                  <div className="w-2 h-2 rounded-full bg-[#89a86c] flex-shrink-0"></div>
                  <span className="font-ploni-aaa font-medium text-white text-xl hover:text-[#89a86c] transition-colors whitespace-nowrap">
                    {item.label}
                  </span>
                </div>
              </Link>
            ))}
          </nav>
        </div>
      </div>

      {/* While a modal dialog locks the page (body[data-scroll-locked]) the floating
          buttons drop below the dialog layer (z-50) so they never cover its content. */}
      {/* Mobile Navigation - Hamburger Only - Hidden when menu is open */}
      <div className={`md:hidden fixed top-4 right-4 z-[100] [body[data-scroll-locked]_&]:z-40 ${isMenuOpen ? 'hidden' : ''}`}>
        <button
          onClick={() => setIsMenuOpen(!isMenuOpen)}
          className="w-12 h-12 flex items-center justify-center"
          aria-label="תפריט"
          aria-expanded={isMobileMenuOpen}
          aria-controls={MOBILE_MENU_ID}
        >
          <div className="flex flex-col gap-1.5 relative w-6 h-5">
            <div className={`absolute w-6 h-0.5 bg-[#314020] transition-all duration-300 ${
              isMenuOpen ? 'top-1/2 -translate-y-1/2 rotate-45 bg-white' : 'top-0'
            }`}></div>
            <div className={`absolute top-1/2 -translate-y-1/2 w-6 h-0.5 bg-[#314020] transition-all duration-300 ${
              isMenuOpen ? 'opacity-0' : 'opacity-100'
            }`}></div>
            <div className={`absolute w-6 h-0.5 bg-[#314020] transition-all duration-300 ${
              isMenuOpen ? 'top-1/2 -translate-y-1/2 -rotate-45 bg-white' : 'bottom-0'
            }`}></div>
          </div>
        </button>
      </div>

      {/* Mobile Menu Overlay - Full screen, no WhatsApp, dots between items */}
      {/* FocusScope keeps Tab inside the menu and returns focus to the hamburger on close;
          DismissableLayer closes it with Escape (only when it is the top layer). */}
      {isMobileMenuOpen && (
        <FocusScope
          asChild
          trapped
          loop
          onUnmountAutoFocus={(event) => {
            if (navigatingRef.current) event.preventDefault();
            navigatingRef.current = false;
          }}
        >
        <DismissableLayer
          asChild
          onEscapeKeyDown={(event) => {
            event.preventDefault();
            setIsMenuOpen(false);
          }}
        >
        <div
          ref={setMobileMenuEl}
          id={MOBILE_MENU_ID}
          role="dialog"
          aria-modal="true"
          aria-label="תפריט ניווט"
          className="md:hidden fixed inset-0 bg-[#11150d] z-[90] flex flex-col items-center justify-center outline-none"
        >
          {/* X button at top right */}
          <button
            onClick={() => setIsMenuOpen(false)}
            className="absolute top-4 right-4 w-12 h-12 flex items-center justify-center"
            aria-label="סגור תפריט"
          >
            <div className="relative w-6 h-6">
              <div className="absolute top-1/2 left-0 w-6 h-0.5 bg-white -translate-y-1/2 rotate-45"></div>
              <div className="absolute top-1/2 left-0 w-6 h-0.5 bg-white -translate-y-1/2 -rotate-45"></div>
            </div>
          </button>
          
          <nav className="flex flex-col items-center">
            {[
              { label: 'בית', href: '/' },
              { label: 'אודות', href: '/about' },
              { label: 'קטלוג', href: '/catalog' },
              { label: 'צור קשר', href: '/contact' }
            ].map((item, index, arr) => (
              <div key={item.label} className="flex flex-col items-center">
                <Link
                  to={item.href}
                  className="cursor-pointer py-4"
                  onClick={() => {
                    navigatingRef.current = item.href !== location.pathname;
                    setIsMenuOpen(false);
                    setTimeout(() => window.scrollTo({ top: 0, behavior: 'instant' }), 0);
                  }}
                >
                  <span className="font-ploni-aaa font-medium text-white text-2xl hover:text-[#89a86c] transition-colors">
                    {item.label}
                  </span>
                </Link>
                {/* Dot separator between items */}
                {index < arr.length - 1 && (
                  <div className="w-2 h-2 rounded-full bg-[#89a86c] my-4"></div>
                )}
              </div>
            ))}
          </nav>
        </div>
        </DismissableLayer>
        </FocusScope>
      )}

      {/* WhatsApp Button - Hidden when mobile menu is open */}
      <div 
        className={`fixed bottom-8 z-[60] [body[data-scroll-locked]_&]:z-40 [body[data-scroll-locked]_&]:transition-none transition-all duration-300 ease-in-out ${
          isMenuOpen ? 'hidden md:block md:right-72' : 'right-4 md:right-12'
        }`}
      >
        <a
          href="https://wa.me/972527614436"
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-center w-16 h-16 md:w-20 md:h-20 bg-[#25D366] rounded-full hover:bg-[#20BA5A] transition-all duration-300 shadow-2xl hover:scale-110"
          style={{
            boxShadow: '0 4px 20px rgba(37, 211, 102, 0.5)',
          }}
          aria-label="WhatsApp"
        >
          <svg
            viewBox="0 0 24 24"
            className="w-9 h-9 md:w-11 md:h-11 fill-white"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z"/>
          </svg>
        </a>
      </div>
    </>
  );
};

export default SideNavigation;