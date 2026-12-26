"use strict";

/* ==========================================
   VEXON - Automatic Gaming News
   Auto Update, Search, Categories, Language
   ========================================== */

document.addEventListener("DOMContentLoaded", function () {

    // ==========================================
    // 1. عناصر HTML
    // ==========================================

    
    const themeBtn = document.getElementById("themeBtn");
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
        !themeBtn ||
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

    const currentLanguage = "en";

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