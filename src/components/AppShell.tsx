"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import {
	useCallback,
	useEffect,
	useRef,
	useState,
	type ReactNode,
} from "react";
import {
	ArrowLeftRight,
	Calendar,
	Command,
	Eye,
	EyeOff,
	HandCoins,
	LayoutDashboard,
	LayoutGrid,
	PanelLeftClose,
	PanelLeftOpen,
	PieChart,
	Plus,
	Repeat,
	Settings,
	Target,
	TrendingUp,
	Wallet,
	X,
} from "lucide-react";
import { Show, SignInButton } from "@clerk/nextjs";
import { ClerkUserAvatar } from "./ClerkUserAvatar";
import { CommandPalette } from "./CommandPalette";
import { QuickRecordSheet } from "./QuickRecordSheet";
import { ThemeCompactToggle, ThemePaletteCompactToggle } from "./ThemeToggle";
import { useWorkspace, useWorkspaceToast } from "./WorkspaceProvider";

function WorkspaceToastBanner() {
	const toast = useWorkspaceToast();
	if (!toast) return null;
	return (
		<div
			role="status"
			className="fixed bottom-[calc(5.25rem+env(safe-area-inset-bottom,0px))] md:bottom-6 left-3.5 right-3.5 md:left-auto md:right-6 md:max-w-sm z-50 rounded-[25px] border-2 border-ink-black bg-eclipse-green px-4 py-3 text-center md:text-left font-ui text-xs sm:text-sm font-medium text-ink-black shadow-lg"
		>
			{toast}
		</div>
	);
}

const NAV_ITEMS = [
	{ href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
	{ href: "/accounts", label: "Akun & CC", icon: Wallet },
	{ href: "/transactions", label: "Transaksi", icon: ArrowLeftRight },
	{ href: "/calendar", label: "Kalender", icon: Calendar },
	{ href: "/budgets", label: "Budget", icon: PieChart },
	{ href: "/investments", label: "Investasi", icon: TrendingUp },
	{ href: "/planning", label: "Rencana", icon: Target },
	{ href: "/debts", label: "Utang", icon: HandCoins },
	{ href: "/recurring", label: "Berulang", icon: Repeat },
	{ href: "/settings", label: "Pengaturan", icon: Settings },
];

const MOBILE_LEFT_TABS = [
	{ href: "/dashboard", label: "Home", icon: LayoutDashboard },
	{ href: "/transactions", label: "Kas", icon: ArrowLeftRight },
];

const MOBILE_RIGHT_TAB = {
	href: "/budgets",
	label: "Budget",
	icon: PieChart,
};

const MOBILE_MORE_ITEMS = [
	{
		href: "/calendar",
		label: "Kalender",
		sublabel: "Heatmap & Jadwal Jatuh Tempo",
		icon: Calendar,
	},
	{
		href: "/investments",
		label: "Investasi",
		sublabel: "Portofolio Saham, Emas & Reksa",
		icon: TrendingUp,
	},
	{
		href: "/accounts",
		label: "Akun & CC",
		sublabel: "Bank, E-Wallet & Limit CC",
		icon: Wallet,
	},
	{
		href: "/planning",
		label: "Rencana",
		sublabel: "Dana Darurat, Goal & Wishlist",
		icon: Target,
	},
	{
		href: "/debts",
		label: "Utang & Piutang",
		sublabel: "Cicilan & Split Bill",
		icon: HandCoins,
	},
	{
		href: "/recurring",
		label: "Berulang",
		sublabel: "Tagihan & Gaji Rutin",
		icon: Repeat,
	},
	{
		href: "/settings",
		label: "Pengaturan",
		sublabel: "Profil, Tema & Telegram",
		icon: Settings,
	},
];

const SIDEBAR_STORAGE_KEY = "dompetku_sidebar_collapsed";

function isRouteActive(pathname: string, href: string) {
	return pathname === href || pathname.startsWith(`${href}/`);
}

export function AppShell({ children }: { children: ReactNode }) {
	const pathname = usePathname();
	const { profile, privacyMode, togglePrivacyMode } = useWorkspace();
	const [cmdOpen, setCmdOpen] = useState(false);
	const [quickRecordOpen, setQuickRecordOpen] = useState(false);
	const [sidebarOverride, setSidebarOverride] = useState<
		"collapsed" | "expanded" | null
	>(null);
	const [moreOpen, setMoreOpen] = useState(false);
	const moreDialogRef = useRef<HTMLDialogElement>(null);

	useEffect(() => {
		const timer = setTimeout(() => {
			try {
				if (
					window.matchMedia("(min-width: 64rem)").matches &&
					localStorage.getItem(SIDEBAR_STORAGE_KEY) === "1"
				) {
					setSidebarOverride("collapsed");
				}
			} catch {
				// ignore storage errors
			}
		}, 0);
		return () => clearTimeout(timer);
	}, []);

	const toggleSidebar = useCallback(() => {
		setSidebarOverride((prev) => {
			const isDesktop =
				typeof window !== "undefined" &&
				window.matchMedia("(min-width: 64rem)").matches;
			const currentlyCollapsed =
				prev === "collapsed" || (prev === null && !isDesktop);
			const next: "collapsed" | "expanded" = currentlyCollapsed
				? "expanded"
				: "collapsed";
			if (isDesktop) {
				try {
					localStorage.setItem(
						SIDEBAR_STORAGE_KEY,
						next === "collapsed" ? "1" : "0",
					);
				} catch {
					// ignore storage errors
				}
			}
			return next;
		});
	}, []);

	const openMoreSheet = useCallback(() => {
		const dialog = moreDialogRef.current;
		if (!dialog) return;
		if (!dialog.open) {
			dialog.showModal();
		}
		setMoreOpen(true);
	}, []);

	const closeMoreSheet = useCallback(() => {
		const dialog = moreDialogRef.current;
		if (dialog?.open) {
			dialog.close();
		}
		setMoreOpen(false);
	}, []);

	useEffect(() => {
		const onKeyDown = (e: KeyboardEvent) => {
			if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
				e.preventDefault();
				if (moreDialogRef.current?.open) {
					moreDialogRef.current.close();
				}
				setCmdOpen((prev) => !prev);
			}
		};
		window.addEventListener("keydown", onKeyDown);
		return () => window.removeEventListener("keydown", onKeyDown);
	}, []);

	// Close mobile bottom sheet on route navigation or when resizing up to web (md+)
	useEffect(() => {
		void pathname;
		if (moreDialogRef.current?.open) {
			moreDialogRef.current.close();
		}
	}, [pathname]);

	useEffect(() => {
		const mql = window.matchMedia("(min-width: 48rem)");
		const onMediaChange = (e: MediaQueryListEvent) => {
			if (e.matches && moreDialogRef.current?.open) {
				moreDialogRef.current.close();
			}
		};
		mql.addEventListener("change", onMediaChange);
		return () => mql.removeEventListener("change", onMediaChange);
	}, []);

	const isSecondaryMobileRoute = MOBILE_MORE_ITEMS.some((item) =>
		isRouteActive(pathname, item.href),
	);

	const isAutoRail = sidebarOverride === null;
	const isCollapsed = sidebarOverride === "collapsed";

	const asideWidthClass = isAutoRail
		? "md:w-[76px] lg:w-60 xl:w-64"
		: isCollapsed
			? "md:w-[76px]"
			: "md:w-60 xl:w-64";

	const contentPadClass = isAutoRail
		? "md:pl-[76px] lg:pl-60 xl:pl-64"
		: isCollapsed
			? "md:pl-[76px]"
			: "md:pl-60 xl:pl-64";

	const showLabelClass = isAutoRail
		? "hidden lg:inline"
		: isCollapsed
			? "hidden"
			: "inline";

	const railOnlyClass = isAutoRail
		? "flex lg:hidden"
		: isCollapsed
			? "flex"
			: "hidden";

	const expandedOnlyClass = isAutoRail
		? "hidden lg:flex"
		: isCollapsed
			? "hidden"
			: "flex";

	return (
		<div className="min-h-dvh app-canvas-bg text-ink-black flex flex-col md:flex-row">
			<a href="#main-content" className="visually-hidden dk-skip-link">
				Lewati ke konten utama
			</a>
			{/* Web Left Sidebar (md auto-rail 76px, lg+ expanded) */}
			<aside
				aria-label="Sidebar aplikasi"
				className={`hidden md:flex md:flex-col md:fixed md:inset-y-0 border-r border-ink-black bg-paper-white z-30 transition-[width] duration-200 ${asideWidthClass}`}
			>
				{/* Floating Edge Toggle Button */}
				<button
					type="button"
					onClick={toggleSidebar}
					aria-label={isCollapsed ? "Perluas sidebar" : "Ubah lebar sidebar"}
					title={isCollapsed ? "Perluas sidebar" : "Ciutkan / perluas sidebar"}
					className="absolute -right-3.5 top-4 z-40 inline-flex h-7 w-7 items-center justify-center rounded-full border border-ink-black bg-paper-white text-ink-black hover:bg-eclipse-green transition-colors cursor-pointer"
				>
					<span className={railOnlyClass}>
						<PanelLeftOpen size={14} strokeWidth={1.6} aria-hidden="true" />
					</span>
					<span className={expandedOnlyClass}>
						<PanelLeftClose size={14} strokeWidth={1.6} aria-hidden="true" />
					</span>
				</button>

				{/* Top Brand Row */}
				<div
					className={`flex h-16 items-center border-b border-ink-black/15 ${
						isAutoRail
							? "justify-center px-2 lg:justify-start lg:px-4"
							: isCollapsed
								? "justify-center px-2"
								: "px-4"
					}`}
				>
					<Link
						href="/"
						aria-label="DompetKu Beranda"
						title="DompetKu Beranda"
						className="font-display text-xl font-bold tracking-tight text-ink-black flex items-center gap-2.5"
					>
						<Image
							src="/logo/wallet-coin-logo-plain.svg"
							alt="Logo DompetKu"
							width={32}
							height={32}
							className="h-8 w-8 shrink-0"
							priority
						/>
						<span className={showLabelClass}>DompetKu</span>
					</Link>
				</div>

				{/* Quick Search / Command Palette */}
				<div
					className={
						isAutoRail
							? "px-2 pt-3 lg:px-3.5 lg:pt-3.5"
							: isCollapsed
								? "px-2 pt-3"
								: "px-3.5 pt-3.5"
					}
				>
					<button
						type="button"
						onClick={() => setCmdOpen(true)}
						aria-label="Cari atau aksi cepat (Ctrl+K)"
						title="Cari / Aksi (Ctrl+K)"
						className={`${railOnlyClass} mx-auto h-9 w-9 items-center justify-center rounded-[25px] border border-ink-black/30 bg-paper-white text-ink-black transition-colors hover:border-ink-black hover:bg-eclipse-green cursor-pointer`}
					>
						<Command size={15} strokeWidth={1.5} aria-hidden="true" />
					</button>
					<button
						type="button"
						onClick={() => setCmdOpen(true)}
						className={`${expandedOnlyClass} w-full items-center justify-between rounded-[25px] border border-ink-black/30 bg-paper-white px-3.5 py-1.5 font-ui text-xs font-medium text-ink-black/75 transition-colors hover:border-ink-black hover:text-ink-black hover:bg-eclipse-green/40 cursor-pointer`}
					>
						<span className="flex items-center gap-2">
							<Command size={13} strokeWidth={1.5} aria-hidden="true" />{" "}
							Cari...
						</span>
						<span className="rounded-[25px] border border-ink-black/25 px-1.5 py-0.5 font-mono-label text-[10px]">
							Ctrl+K
						</span>
					</button>
				</div>

				{/* Navigation Links */}
				<nav
					aria-label="Navigasi utama"
					className={`flex-1 py-3 space-y-0.5 overflow-y-auto [scrollbar-width:thin] ${
						isAutoRail ? "px-2 lg:px-3" : isCollapsed ? "px-2" : "px-3"
					}`}
				>
					{NAV_ITEMS.map((item) => {
						const Icon = item.icon;
						const active = isRouteActive(pathname, item.href);
						return (
							<Link
								key={item.href}
								href={item.href}
								aria-current={active ? "page" : undefined}
								title={item.label}
								className={`flex items-center rounded-[25px] border font-ui text-[15px] tracking-[-0.01em] transition-colors ${
									isAutoRail
										? "h-10 w-full justify-center px-0 lg:h-auto lg:justify-start lg:gap-3 lg:px-3.5 lg:py-2"
										: isCollapsed
											? "h-10 w-full justify-center px-0"
											: "gap-3 px-3.5 py-2"
								} ${
									active
										? "border-ink-black bg-eclipse-green text-ink-black font-bold"
										: "border-transparent font-medium text-ink-black/85 hover:text-ink-black hover:border-ink-black/30 hover:bg-eclipse-green/30"
								}`}
							>
								<Icon
									size={17}
									strokeWidth={active ? 1.8 : 1.35}
									aria-hidden="true"
								/>
								<span className={`${showLabelClass} truncate`}>
									{item.label}
								</span>
							</Link>
						);
					})}
				</nav>

				{/* Minimalist Footer */}
				<div className="border-t border-ink-black/15">
					{/* Compact Rail Footer */}
					<div className={`${railOnlyClass} flex-col items-center gap-2 p-2.5`}>
						<ThemePaletteCompactToggle iconOnly />
						<ThemeCompactToggle iconOnly />
						<button
							type="button"
							onClick={togglePrivacyMode}
							aria-pressed={privacyMode}
							aria-label={
								privacyMode
									? "Nonaktifkan Privacy Mode"
									: "Aktifkan Privacy Mode"
							}
							title={privacyMode ? "Privacy Mode: ON" : "Privacy Mode: OFF"}
							className={`inline-flex h-9 w-9 items-center justify-center rounded-[25px] border border-ink-black cursor-pointer transition-colors ${
								privacyMode
									? "bg-ink-black text-paper-white"
									: "bg-paper-white text-ink-black hover:bg-eclipse-green"
							}`}
						>
							{privacyMode ? (
								<EyeOff size={15} strokeWidth={1.5} aria-hidden="true" />
							) : (
								<Eye size={15} strokeWidth={1.5} aria-hidden="true" />
							)}
						</button>
						<div
							title={profile.full_name}
							className="pt-1 flex items-center justify-center"
						>
							<ClerkUserAvatar />
						</div>
					</div>

					{/* Expanded Sidebar Footer */}
					<div className={`${expandedOnlyClass} flex-col gap-2.5 p-3.5`}>
						<div className="flex items-center gap-1.5">
							<ThemePaletteCompactToggle />
							<ThemeCompactToggle iconOnly />
							<button
								type="button"
								onClick={togglePrivacyMode}
								aria-pressed={privacyMode}
								aria-label={
									privacyMode
										? "Nonaktifkan Privacy Mode"
										: "Aktifkan Privacy Mode"
								}
								title={
									privacyMode
										? "Privacy Mode: ON (angka disensor)"
										: "Privacy Mode: OFF"
								}
								className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[25px] border border-ink-black cursor-pointer transition-colors ${
									privacyMode
										? "bg-ink-black text-paper-white"
										: "bg-paper-white text-ink-black hover:bg-eclipse-green"
								}`}
							>
								{privacyMode ? (
									<EyeOff size={15} strokeWidth={1.5} aria-hidden="true" />
								) : (
									<Eye size={15} strokeWidth={1.5} aria-hidden="true" />
								)}
							</button>
						</div>

						<div className="flex items-center gap-2.5 rounded-[25px] border border-ink-black/25 px-3 py-2">
							<ClerkUserAvatar />
							<div className="min-w-0 flex-1">
								<p className="font-ui text-sm font-bold leading-tight truncate">
									{profile.full_name}
								</p>
								{profile.email && (
									<p className="font-mono-label text-[9px] truncate opacity-65">
										{profile.email}
									</p>
								)}
							</div>
						</div>
					</div>
				</div>
			</aside>

			{/* Main Content Area */}
			<div
				className={`flex-1 min-w-0 w-full overflow-x-clip pb-[calc(5.75rem+env(safe-area-inset-bottom,0px))] md:pb-10 transition-[padding] duration-200 ${contentPadClass}`}
			>
				{/* Compact Mobile Top Header (< md) */}
				<header className="md:hidden sticky top-0 z-30 flex items-center justify-between gap-2 border-b border-ink-black bg-paper-white/95 backdrop-blur-sm px-3.5 py-2.5">
					<Link
						href="/dashboard"
						className="inline-flex items-center gap-2 font-display text-base font-bold tracking-tight text-ink-black min-w-0"
					>
						<Image
							src="/logo/wallet-coin-logo.svg"
							alt="Logo DompetKu"
							width={28}
							height={28}
							className="h-7 w-7 shrink-0"
							priority
							unoptimized
						/>
						<span className="truncate">DompetKu</span>
					</Link>

					<div className="flex items-center gap-1.5 shrink-0">
						<button
							type="button"
							onClick={() => setCmdOpen(true)}
							aria-label="Cari atau aksi cepat"
							className="compact-chip-btn inline-flex h-9 w-9 items-center justify-center rounded-[25px] border border-ink-black bg-paper-white text-ink-black hover:bg-eclipse-green cursor-pointer"
						>
							<Command size={15} strokeWidth={1.6} aria-hidden="true" />
						</button>
						<button
							type="button"
							onClick={togglePrivacyMode}
							aria-pressed={privacyMode}
							aria-label={
								privacyMode
									? "Nonaktifkan Privacy Mode"
									: "Aktifkan Privacy Mode"
							}
							className={`compact-chip-btn inline-flex h-9 w-9 items-center justify-center rounded-[25px] border border-ink-black cursor-pointer transition-colors ${
								privacyMode
									? "bg-ink-black text-paper-white"
									: "bg-paper-white text-ink-black hover:bg-eclipse-green"
							}`}
						>
							{privacyMode ? (
								<EyeOff size={15} strokeWidth={1.6} aria-hidden="true" />
							) : (
								<Eye size={15} strokeWidth={1.6} aria-hidden="true" />
							)}
						</button>
						<ClerkUserAvatar />
					</div>
				</header>

				<main
					id="main-content"
					tabIndex={-1}
					className="mx-auto w-full min-w-0 max-w-[1240px] px-3 sm:px-6 lg:px-8 py-4 sm:py-6 md:py-7 focus:outline-none"
				>
					{children}
				</main>
			</div>

			{/* Mobile Sticky Bottom Navigation (< md / < 768px): Home · Kas · [+ Catat] · Budget · Lainnya */}
			<nav
				aria-label="Navigasi bawah mobile"
				className="eclipse-mobile-bottom-nav md:hidden fixed inset-x-0 bottom-0 z-40 border-t border-ink-black bg-paper-white/95 backdrop-blur-sm pt-1.5"
			>
				<div className="grid grid-cols-5 items-center gap-1">
					{MOBILE_LEFT_TABS.map((item) => {
						const Icon = item.icon;
						const active =
							!moreOpen && !quickRecordOpen && isRouteActive(pathname, item.href);
						return (
							<Link
								key={item.href}
								href={item.href}
								aria-current={active ? "page" : undefined}
								className={`flex min-w-0 min-h-12 flex-col items-center justify-center gap-0.5 rounded-[20px] border px-0.5 py-1 text-[10px] sm:text-[11px] font-ui font-medium tracking-tight transition-colors ${
									active
										? "border-ink-black bg-eclipse-green text-ink-black font-bold"
										: "border-transparent text-ink-black"
								}`}
							>
								<Icon
									size={17}
									strokeWidth={active ? 1.8 : 1.4}
									aria-hidden="true"
								/>
								<span className="truncate max-w-full">{item.label}</span>
							</Link>
						);
					})}

					{/* Center Thumb-Zone Quick Record Trigger */}
					<button
						type="button"
						onClick={() => {
							if (moreOpen) closeMoreSheet();
							setQuickRecordOpen(true);
						}}
						aria-label="Catat transaksi cepat"
						className="flex min-w-0 min-h-12 flex-col items-center justify-center gap-0.5 rounded-[22px] border border-ink-black bg-eclipse-green px-1 py-1 text-[10px] sm:text-[11px] font-ui font-bold tracking-tight text-ink-black shadow-[0_3px_12px_rgba(139,214,70,0.35)] active:scale-95 transition-transform cursor-pointer"
					>
						<Plus size={19} strokeWidth={2.2} aria-hidden="true" />
						<span className="truncate max-w-full">Catat</span>
					</button>

					{/* Budget Primary Tab */}
					{(() => {
						const BudgetIcon = MOBILE_RIGHT_TAB.icon;
						const budgetActive =
							!moreOpen &&
							!quickRecordOpen &&
							isRouteActive(pathname, MOBILE_RIGHT_TAB.href);
						return (
							<Link
								href={MOBILE_RIGHT_TAB.href}
								aria-current={budgetActive ? "page" : undefined}
								className={`flex min-w-0 min-h-12 flex-col items-center justify-center gap-0.5 rounded-[20px] border px-0.5 py-1 text-[10px] sm:text-[11px] font-ui font-medium tracking-tight transition-colors ${
									budgetActive
										? "border-ink-black bg-eclipse-green text-ink-black font-bold"
										: "border-transparent text-ink-black"
								}`}
							>
								<BudgetIcon
									size={17}
									strokeWidth={budgetActive ? 1.8 : 1.4}
									aria-hidden="true"
								/>
								<span className="truncate max-w-full">
									{MOBILE_RIGHT_TAB.label}
								</span>
							</Link>
						);
					})()}

					<button
						type="button"
						onClick={() => (moreOpen ? closeMoreSheet() : openMoreSheet())}
						aria-expanded={moreOpen}
						aria-controls="mobile-more-sheet"
						className={`flex min-w-0 min-h-12 flex-col items-center justify-center gap-0.5 rounded-[20px] border px-0.5 py-1 text-[10px] sm:text-[11px] font-ui font-medium tracking-tight transition-colors cursor-pointer ${
							moreOpen || isSecondaryMobileRoute
								? "border-ink-black bg-eclipse-green text-ink-black font-bold"
								: "border-transparent text-ink-black"
						}`}
					>
						{moreOpen ? (
							<X size={17} strokeWidth={1.8} aria-hidden="true" />
						) : (
							<LayoutGrid
								size={17}
								strokeWidth={isSecondaryMobileRoute ? 1.8 : 1.4}
								aria-hidden="true"
							/>
						)}
						<span className="truncate max-w-full">Lainnya</span>
					</button>
				</div>
			</nav>

			{/* Mobile "Lainnya" Bottom Sheet (<dialog> top-layer modal) */}
			<dialog
				id="mobile-more-sheet"
				ref={moreDialogRef}
				aria-label="Menu navigasi lainnya"
				{...({ closedby: "any" } as Record<string, string>)}
				onClose={() => setMoreOpen(false)}
				onClick={(e) => {
					if (e.target === e.currentTarget) closeMoreSheet();
				}}
				className="md:hidden fixed inset-0 m-0 h-full w-full max-h-none max-w-none border-0 bg-transparent p-0 text-ink-black backdrop:bg-black/60"
			>
				<div
					className="flex min-h-full flex-col justify-end"
					onClick={(e) => {
						if (e.target === e.currentTarget) closeMoreSheet();
					}}
				>
					<div className="eclipse-mobile-sheet rounded-t-[25px] border-t-2 border-x border-ink-black bg-paper-white px-4 pt-4 max-h-[85dvh] overflow-y-auto space-y-4">
						<div className="flex items-center justify-between gap-3 border-b border-ink-black pb-3">
							<Link
								href="/"
								onClick={closeMoreSheet}
								className="font-display text-lg font-bold tracking-tight text-ink-black flex items-center gap-2.5"
							>
								<Image
									src="/logo/wallet-coin-logo.svg"
									alt="Logo DompetKu"
									width={32}
									height={32}
									className="h-8 w-8 shrink-0"
									priority
									unoptimized
								/>
								<span>DompetKu</span>
							</Link>
							<button
								type="button"
								onClick={closeMoreSheet}
								className="inline-flex min-h-11 items-center gap-1.5 rounded-[25px] border border-ink-black bg-paper-white px-3.5 py-2 font-ui text-xs font-medium text-ink-black cursor-pointer"
							>
								<X size={14} strokeWidth={1.5} aria-hidden="true" /> Tutup
							</button>
						</div>

						{/* Secondary Routes */}
						<div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
							{MOBILE_MORE_ITEMS.map((item) => {
								const Icon = item.icon;
								const active = isRouteActive(pathname, item.href);
								return (
									<Link
										key={item.href}
										href={item.href}
										aria-current={active ? "page" : undefined}
										onClick={closeMoreSheet}
										className={`flex items-center gap-3 rounded-[25px] border border-ink-black p-3.5 transition-colors ${
											active
												? "bg-eclipse-green text-ink-black"
												: "bg-paper-white text-ink-black"
										}`}
									>
										<span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[25px] border border-ink-black bg-paper-white text-ink-black">
											<Icon size={18} strokeWidth={1.5} aria-hidden="true" />
										</span>
										<span className="min-w-0">
											<span className="block font-ui text-base font-bold leading-tight">
												{item.label}
											</span>
											<span className="block font-ui text-xs opacity-75 truncate">
												{item.sublabel}
											</span>
										</span>
									</Link>
								);
							})}
						</div>

						{/* Quick Controls */}
						<div className="space-y-2 border-t border-ink-black pt-3">
							<button
								type="button"
								onClick={() => {
									closeMoreSheet();
									setCmdOpen(true);
								}}
								className="flex min-h-11 w-full items-center justify-between rounded-[25px] border border-ink-black bg-paper-white px-4 py-2.5 font-ui text-xs font-medium text-ink-black cursor-pointer"
							>
								<span className="flex items-center gap-2">
									<Command size={14} strokeWidth={1.5} aria-hidden="true" />{" "}
									Cari / Aksi Cepat
								</span>
								<span>Buka</span>
							</button>

							<div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
								<ThemePaletteCompactToggle />
								<ThemeCompactToggle />
								<button
									type="button"
									onClick={togglePrivacyMode}
									aria-pressed={privacyMode}
									className={`flex min-h-11 items-center justify-between rounded-[25px] border border-ink-black px-4 py-2 font-ui text-xs font-medium cursor-pointer ${
										privacyMode
											? "bg-ink-black text-paper-white"
											: "bg-paper-white text-ink-black"
									}`}
								>
									<span className="flex items-center gap-1.5">
										{privacyMode ? (
											<EyeOff size={14} strokeWidth={1.5} aria-hidden="true" />
										) : (
											<Eye size={14} strokeWidth={1.5} aria-hidden="true" />
										)}
										Privasi
									</span>
									<span>{privacyMode ? "Aktif" : "Mati"}</span>
								</button>
							</div>

							<div className="flex items-center justify-between gap-3 rounded-[25px] border border-ink-black/30 px-4 py-2.5">
								<div className="flex items-center gap-2.5 min-w-0">
									<ClerkUserAvatar />
									<div className="min-w-0">
										<p className="font-ui text-base font-bold leading-tight truncate">
											{profile.full_name}
										</p>
										{profile.email && (
											<p className="font-mono-label text-[10px] truncate opacity-70">
												{profile.email}
											</p>
										)}
									</div>
								</div>
								<Show when="signed-out">
									<SignInButton>
										<button
											type="button"
											onClick={closeMoreSheet}
											className="inline-flex min-h-10 items-center rounded-[100px] border border-ink-black bg-ink-black px-4 py-2 font-ui text-xs font-medium text-paper-white cursor-pointer"
										>
											Masuk
										</button>
									</SignInButton>
								</Show>
							</div>
						</div>
					</div>
				</div>
			</dialog>

			<WorkspaceToastBanner />

			{cmdOpen ? (
				<CommandPalette
					open
					onClose={() => setCmdOpen(false)}
					onOpenQuickRecord={() => setQuickRecordOpen(true)}
				/>
			) : null}

			{quickRecordOpen ? (
				<QuickRecordSheet onClose={() => setQuickRecordOpen(false)} />
			) : null}
		</div>
	);
}
