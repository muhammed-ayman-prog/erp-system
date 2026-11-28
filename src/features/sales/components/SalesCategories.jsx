import {
  FlaskConical,
  Leaf,
  Sparkles,
  Star,
  Tag,
} from "lucide-react";
import AppButton from "../../../components/ui/AppButton";

export default function SalesCategories({
  isMobile,
  mainTab,
  setMainTab,
  setSubTab,
  setPopupStep,
  setShowPopup,
  customCategories = [],
  t,
}) {
  const baseCategories = [
    {
      key: "french",
      label: t("products.french"),
      icon: <FlaskConical size={18} />,
      onClick: () => {
        setMainTab("french");
        setSubTab(null);
      },
    },
    {
      key: "oriental",
      label: t("products.oriental"),
      icon: <Leaf size={18} />,
      onClick: () => {
        setPopupStep("oriental");
        setShowPopup(true);
      },
    },
    {
      key: "body",
      label: t("products.body"),
      icon: <Sparkles size={18} />,
      onClick: () => {
        setPopupStep("body");
        setShowPopup(true);
      },
    },
    {
      key: "original",
      label: t("products.original"),
      icon: <Star size={18} />,
      onClick: () => {
        setMainTab("original");
        setSubTab(null);
      },
    },
  ];

  const dynamicCategories = customCategories.map((category) => ({
    key: `custom:${category.key}`,
    label: category.name,
    icon: <Tag size={18} />,
    onClick: () => {
      setMainTab(`custom:${category.key}`);
      setSubTab(null);
      setPopupStep(null);
      setShowPopup(false);
    },
  }));

  const categories = [...baseCategories, ...dynamicCategories];

  return (
    <div
      className="sales-categories hide-scroll"
      style={{
        display: "flex",
        flexDirection: isMobile ? "row" : "column",
        gap: 10,
        overflowX: isMobile ? "auto" : "visible",
        overflowY: "visible",
        scrollbarWidth: "none",
        msOverflowStyle: "none",
        paddingBottom: isMobile ? 4 : 0,
      }}
    >
      {categories.map((item) => {
        const active =
          mainTab === item.key ||
          (item.key.startsWith("custom:") && mainTab === item.key);

        return (
          <AppButton
            key={item.key}
            size="lg"
            leftIcon={item.icon}
            justify="flex-start"
            fullWidth={!isMobile}
            variant={active ? "primary" : "secondary"}
            onClick={item.onClick}
            style={{
              flexShrink: 0,
              minWidth: isMobile ? 150 : "100%",
              fontWeight: active ? 700 : 600,
            }}
          >
            {item.label}
          </AppButton>
        );
      })}
    </div>
  );
}
