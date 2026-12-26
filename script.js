"use strict";

/* ==========================================
   VEXON - Automatic Gaming News
   Auto Update, Search, Categories, Language
   ========================================== */

document.addEventListener("DOMContentLoaded", function () {

    // ==========================================
    // 1. عناصر HTML
    // ==========================================

    
    
    const themeSelect = document.getElementById("themeSelect");
    const searchInput = document.getElementById("searchInput");
    const refreshBtn = document.getElementById("refreshBtn");
    const newsContainer = document.getElementById("newsContainer");
    const newsStatus = document.getElementById("newsStatus");
    const noResults = document.getElementById("noResults");

    const categoryButtons = document.querySelectorAll(
        ".category-button"
    );

    // بررسی وجود عناصر ضروری
    if (
        !searchInput ||
        !refreshBtn ||
        !newsContainer ||
        !newsStatus ||
        !noResults
    ) {
        console.error(
            "VEXON: بعضی از عناصر HTML پیدا نشدند. index.html را بررسی کن."
        );
        return;
    }

    // ==========================================
    // 2. تنظیمات اولیه
    // ==========================================

    let currentLanguage = localStorage.getItem("vexon-language") === "fa" ? "fa" : "en";

    let currentTheme =
        localStorage.getItem("vexon-theme") || "midnight";

    let selectedCategory = "all";

    let allNews = [];

    let isLoading = false;

    // زمان آخرین درخواست دریافت اخبار
    let lastFetchTime = 0;

    // فاصله به‌روزرسانی خودکار: 5 دقیقه
    const UPDATE_INTERVAL = 5 * 60 * 1000;

    // ==========================================
    // 3. منابع اخبار
    // ==========================================

    const newsFeeds = [
        {
            name: "IGN",
            url: "https://feeds.feedburner.com/ign/news"
        },
        {
            name: "The Verge",
            url: "https://www.theverge.com/rss/games/index.xml"
        },
        {
            name: "PC Gamer",
            url: "https://www.pcgamer.com/rss/"
        }
    ];

    // ==========================================
    // 4. پیام‌های فارسی و انگلیسی
    // ==========================================

    const messages = {
        loading: {
            fa: "در حال دریافت جدیدترین اخبار...",
            en: "Loading the latest gaming news..."
        },

        loaded: {
            fa: "اخبار با موفقیت دریافت شدند.",
            en: "News loaded successfully."
        },

        failed: {
            fa: "اخبار دریافت نشدند. اتصال اینترنت یا سرویس خبر را بررسی کن.",
            en: "Could not load news. Check your internet connection or news service."
        },

        noResults: {
            fa: "نتیجه‌ای پیدا نشد. عبارت دیگری را امتحان کن.",
            en: "No results found. Try another search."
        },

        refreshing: {
            fa: "در حال به‌روزرسانی اخبار...",
            en: "Refreshing news..."
        },

        partial: {
            fa: "بعضی منابع در دسترس نبودند؛ اخبار منابع دیگر نمایش داده شده‌اند.",
            en: "Some sources were unavailable. Showing available news."
        }
    };

    // ==========================================
    // 5. ایمن‌سازی متن‌ها
    // ==========================================

    function escapeHTML(value) {
        return String(value ?? "").replace(
            /[&<>"']/g,
            function (character) {

                const replacements = {
                    "&": "&amp;",
                    "<": "&lt;",
                    ">": "&gt;",
                    '"': "&quot;",
                    "'": "&#39;"
                };

                return replacements[character];
            }
        );
    }

    // حذف تگ‌های HTML از توضیحات خبر
    function stripHTML(value) {
        const temporary = document.createElement("div");

        temporary.innerHTML = value || "";

        return (
            temporary.textContent ||
            temporary.innerText ||
            ""
        )
            .replace(/\s+/g, " ")
            .trim();
    }

    // ==========================================
    // 6. بررسی اعتبار لینک‌ها
    // ==========================================

    function isValidLink(value) {
        try {
            const url = new URL(value);

            return (
                url.protocol === "https:" ||
                url.protocol === "http:"
            );

        } catch {
            return false;
        }
    }

    function isValidImageURL(value) {
        return isValidLink(value);
    }

    // ==========================================
    // 7. پیدا کردن عکس خبر
    // ==========================================

    function extractImage(item) {

        // عکس بندانگشتی
        if (
            item.thumbnail &&
            isValidImageURL(item.thumbnail)
        ) {
            return item.thumbnail;
        }

        // عکس پیوست‌شده به خبر
        if (
            item.enclosure &&
            item.enclosure.link &&
            isValidImageURL(item.enclosure.link)
        ) {
            return item.enclosure.link;
        }

        // تلاش برای پیدا کردن عکس در توضیحات خبر
        const description =
            item.description || item.content || "";

        const match = description.match(
            /<img[^>]+src=["']([^"']+)["']/i
        );

        if (
            match &&
            match[1] &&
            isValidImageURL(match[1])
        ) {
            return match[1];
        }

        // اگر عکس پیدا نشد
        return "";
    }

    // ==========================================
    // 8. دسته‌بندی خودکار اخبار
    // ==========================================

    function detectCategory(title, description) {
        const text = (title + " " + description).toLowerCase();
        const rules = [
            ["reviews", /\b(review|reviews|hands-on|verdict)\b/],
            ["updates", /\b(dlc|patch|update|expansion|season pass|hotfix)\b/],
            ["consoles", /\b(console|consoles|playstation|ps5|xbox|nintendo switch)\b/],
            ["releases", /\b(launch|launches|release|releases|release date|trailer|announced)\b/],
            ["action", /\b(action|adventure|open world|shooter|rpg)\b/],
            ["industry", /\b(studio|developer|layoffs|industry|publisher|gaming news)\b/]
        ];
        return rules.find(([, pattern]) => pattern.test(text))?.[0] || "industry";
    }

    function getCategoryName(category) {
        return ({releases:"New Releases", updates:"Updates & DLC", reviews:"Reviews",
            consoles:"Consoles", action:"Action & Adventure", industry:"Industry"})[category] || "General";
    }

;
    const labels = {
        Home:"خانه", News:"اخبار", Sources:"منابع", Theme:"پوسته",
        "Midnight Blue":"آبی تیره", "Cyber Purple":"بنفش سایبری",
        "The World of Gaming":"دنیای بازی‌ها", "THE LATEST":"جدیدترین‌ها",
        "Latest Gaming News":"آخرین اخبار بازی‌ها",
        "Fresh stories from gaming news sources":"تازه‌ترین خبرها از منابع بازی",
        Refresh:"تازه‌سازی", "All News":"همه اخبار", "New Releases":"عرضه‌های جدید",
        "Updates & DLC":"آپدیت و بسته‌های الحاقی", Reviews:"نقد و بررسی",
        Consoles:"کنسول‌ها", "Action & Adventure":"اکشن و ماجراجویی", Industry:"صنعت بازی",
        "NEWS SOURCES":"منابع خبری", "Where Do the Stories Come From?":"خبرها از کجا می‌آیند؟",
        "Gaming news and reviews":"اخبار و نقد بازی", "Gaming and technology":"بازی و فناوری",
        "PC gaming news":"اخبار بازی‌های رایانه‌ای", "No news found":"خبری پیدا نشد",
        "Try another search term.":"عبارت دیگری را امتحان کنید.",
        "Your world of gaming, always updated.":"دنیای بازی‌ها، همیشه به‌روز."
    };
    document.querySelectorAll("[data-en]").forEach(el => el.dataset.original = el.dataset.en);
    function applyLanguage() {
        const fa = currentLanguage === "fa";
        document.documentElement.lang = currentLanguage;
        document.documentElement.dir = fa ? "rtl" : "ltr";
        document.querySelectorAll("[data-en], .category-button").forEach(el => {
            if (!el.dataset.original) el.dataset.original = el.textContent.trim();
            const en = el.dataset.original;
            el.textContent = fa ? (labels[en] || en) : en;
        });
        document.querySelectorAll("#home, .hero-content").forEach(el => el.dir = currentLanguage === "fa" ? "rtl" : "ltr");
        searchInput.placeholder = fa ? "جست‌وجوی اخبار بازی..." : "Search gaming news...";
        document.getElementById("languageSelect").value = currentLanguage;
        render();
    }
    function render() {
        const query = searchInput.value.trim().toLowerCase();
        const filtered = allNews.filter(n => (selectedCategory === "all" || n.category === selectedCategory) && (n.title+" "+n.description+" "+n.source).toLowerCase().includes(query));
        newsContainer.innerHTML = filtered.map(n => `<article class="news-card">
            ${n.image ? `<img class="news-image" src="${escapeHTML(n.image)}" alt="" loading="lazy">` : ""}
            <div class="news-card-content"><span class="news-source">${escapeHTML(n.source)} · ${escapeHTML(currentLanguage === "fa" ? labels[getCategoryName(n.category)] || getCategoryName(n.category) : getCategoryName(n.category))}</span>
            <h3><a href="${escapeHTML(n.link)}" target="_blank" rel="noopener noreferrer">${escapeHTML(n.title)}</a></h3>
            <p>${escapeHTML(n.description.slice(0,180))}</p></div></article>`).join("");
        noResults.hidden = !allNews.length || filtered.length > 0;
    }
    async function fetchFeed(feed) {
        const url = "https://api.rss2json.com/v1/api.json?rss_url=" + encodeURIComponent(feed.url);
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 15000);
        try {
            try {
            const response = await fetch(url, {signal:controller.signal});
            if (!response.ok) throw new Error("HTTP " + response.status);
            const data = await response.json();
            if (data.status !== "ok" || !Array.isArray(data.items)) throw new Error("Feed unavailable");
            return data.items.filter(i => isValidLink(i.link)).map(i => {
                const title = stripHTML(i.title);
                const description = stripHTML(i.description || i.content);
                return {title, description, link:i.link, source:feed.name, image:extractImage(i), date:Date.parse(i.pubDate)||0, category:detectCategory(title,description)};
            });

            } catch (error) {
                if (controller.signal.aborted) throw error;
                const proxy = "https://api.allorigins.win/get?url=" + encodeURIComponent(feed.url);
                const res = await fetch(proxy, {signal:controller.signal});
                if (!res.ok) throw new Error("RSS proxy unavailable");
                const payload = await res.json();
                const xml = new DOMParser().parseFromString(payload.contents || "", "text/xml");
                return Array.from(xml.querySelectorAll("item")).map(item => {
                    const get = name => item.querySelector(name)?.textContent || "";
                    const title = stripHTML(get("title"));
                    const raw = get("description");
                    const description = stripHTML(raw);
                    return {title, description, link:get("link"), source:feed.name,
                        image:extractImage({description:raw}), date:Date.parse(get("pubDate"))||0,
                        category:detectCategory(title,description)};
                }).filter(n => isValidLink(n.link));
            }
        } finally { clearTimeout(timer); }
    }
    async function loadNews() {
        if (isLoading) return;
        isLoading = true;
        refreshBtn.disabled = true;
        newsStatus.textContent = messages[allNews.length ? "refreshing" : "loading"][currentLanguage];
        const results = await Promise.allSettled(newsFeeds.map(fetchFeed));
        const items = results.flatMap(r => r.status === "fulfilled" ? r.value : []);
        if (items.length) {
            allNews = [...new Map(items.map(n => [n.link,n])).values()].sort((a,b) => b.date-a.date);
            lastFetchTime = Date.now();
            newsStatus.textContent = messages[results.some(r => r.status === "rejected") ? "partial" : "loaded"][currentLanguage];
        } else {
            newsStatus.textContent = messages.failed[currentLanguage];
            if (!allNews.length) newsContainer.innerHTML = "";
        }
        render();
        refreshBtn.disabled = false;
        isLoading = false;
    }
    document.body.classList.remove("theme-midnight","theme-cyber"); document.body.classList.add("theme-"+currentTheme);
    themeSelect.value = currentTheme;
    themeSelect.addEventListener("change", () => {
        currentTheme = themeSelect.value;
        document.body.classList.remove("theme-midnight","theme-cyber"); document.body.classList.add("theme-"+currentTheme);
        localStorage.setItem("vexon-theme",currentTheme);
    });
    document.getElementById("languageSelect").addEventListener("change", e => {
        currentLanguage = e.target.value;
        localStorage.setItem("vexon-language",currentLanguage);
        applyLanguage();
    });
    searchInput.addEventListener("input",render);
    refreshBtn.addEventListener("click",loadNews);
    categoryButtons.forEach(btn => btn.addEventListener("click", () => {
        selectedCategory = btn.dataset.category;
        categoryButtons.forEach(b => b.classList.toggle("active",b === btn));
        render();
    }));
    applyLanguage();
    loadNews();
    setInterval(loadNews,UPDATE_INTERVAL);
});
