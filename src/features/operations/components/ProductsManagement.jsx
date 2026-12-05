import SectionCard from "../../../components/ui/layout/SectionCard";
import SearchInput from "../../../components/ui/forms/SearchInput";
import AccordionGroup from "../../../components/ui/layout/AccordionGroup";

import ProductRow from "./ProductRow";

import {
  groupContainers,
  groupOils,
} from "../../../utils/productGroups";

import { formatInteger } from "../../../utils/numberFormat";
import { theme } from "../../../theme";
import { useTranslate } from "../../../useTranslate";

export default function ProductsManagement({
  openProductHistory,

  groupedProducts,

  openGroups,
  setOpenGroups,

  openContainerGroups,
  setOpenContainerGroups,

  openOilGroups,
  setOpenOilGroups,

  handleArchiveProduct,

  productSearch,
  setProductSearch,

  setEditingProduct,
  setEditProductData,
}) {
  const { tt, lang } = useTranslate();

  const renderProductRow = (product) => (
    <ProductRow
      key={product.id}
      product={product}
      openProductHistory={openProductHistory}
      handleArchiveProduct={handleArchiveProduct}
      setEditingProduct={setEditingProduct}
      setEditProductData={setEditProductData}
    />
  );

  const getGroupTitle = (groupName, count) => {
    const titles = {
      oil: tt("الزيوت", "Oils"),
      container: tt("العبوات", "Containers"),
      product: tt("المنتجات", "Products"),
      original: tt("الأوريجنال", "Originals"),
      packaging: tt("التغليف", "Packaging"),
    };

    return `${titles[groupName] || groupName} (${formatInteger(count, lang)})`;
  };

  const getContainerGroupTitle = (groupName, count) => {
    const titles = {
      bottle: tt("زجاجات", "Bottles"),
      box: tt("علب", "Boxes"),
      sample: tt("عينات", "Samples"),
    };

    return `${titles[groupName] || groupName} (${formatInteger(count, lang)})`;
  };

  const getOilGroupTitle = (groupName, count) => {
    const titles = {
      French: tt("فرنسي", "French"),
      "Oriental-A": tt("شرقي A", "Oriental A"),
      "Oriental-B": tt("شرقي B", "Oriental B"),
      "Oriental-C": tt("شرقي C", "Oriental C"),
      Musk: tt("مسك", "Musks"),
    };

    return `${titles[groupName] || groupName} (${formatInteger(count, lang)})`;
  };

  return (
    <SectionCard
      title={tt("إدارة المنتجات", "Products Management")}
      style={{
        marginTop: "25px",
        width: "100%",
        boxSizing: "border-box",
      }}
    >
      {/* Search */}
      <SearchInput
        value={productSearch}
        onChange={(e) => setProductSearch(e.target.value)}
        placeholder={tt("ابحث عن المنتجات...", "Search products...")}
      />

      {/* Product Groups */}
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: "14px",
          marginTop: theme.spacing.xl,
        }}
      >
        {Object.entries(groupedProducts).map(
          ([groupName, items]) => (
            <AccordionGroup
              key={groupName}
              title={getGroupTitle(
                groupName,
                items.length
              )}
              isOpen={openGroups[groupName]}
              onToggle={() =>
                setOpenGroups((prev) => ({
                  ...prev,
                  [groupName]:
                    !prev[groupName],
                }))
              }
            >
              {openGroups[groupName] && (
                <>
                  {/* Containers */}
                  {groupName === "container" &&
                    Object.entries(
                      groupContainers(items)
                    ).map(
                      ([subGroup, subItems]) => (
                        <div
                          key={subGroup}
                          style={{
                            marginBottom: "14px",
                          }}
                        >
                          <AccordionGroup
                            title={getContainerGroupTitle(
                              subGroup,
                              subItems.length
                            )}
                            isOpen={
                              openContainerGroups[
                                subGroup
                              ]
                            }
                            onToggle={() =>
                              setOpenContainerGroups(
                                (prev) => ({
                                  ...prev,
                                  [subGroup]:
                                    !prev[
                                      subGroup
                                    ],
                                })
                              )
                            }
                            background={
                              theme.colors.borderLight
                            }
                            buttonStyle={{
                              padding:
                                "10px 14px",
                            }}
                          >
                            {openContainerGroups[
                              subGroup
                            ] && (
                              <div
                                style={{
                                  display: "flex",
                                  flexDirection:
                                    "column",
                                  gap: theme.spacing.md,
                                  paddingTop:
                                    "10px",
                                }}
                              >
                                {subItems.map(
                                  renderProductRow
                                )}
                              </div>
                            )}
                          </AccordionGroup>
                        </div>
                      )
                    )}

                  {/* Oils */}
                  {groupName === "oil" &&
                    Object.entries(
                      groupOils(items)
                    ).map(
                      ([oilGroup, oilItems]) => (
                        <div
                          key={oilGroup}
                          style={{
                            marginBottom: "14px",
                          }}
                        >
                          <AccordionGroup
                            title={getOilGroupTitle(
                              oilGroup,
                              oilItems.length
                            )}
                            isOpen={
                              openOilGroups[
                                oilGroup
                              ]
                            }
                            onToggle={() =>
                              setOpenOilGroups(
                                (prev) => ({
                                  ...prev,
                                  [oilGroup]:
                                    !prev[
                                      oilGroup
                                    ],
                                })
                              )
                            }
                            background={
                              theme.colors.infoSoft
                            }
                            buttonStyle={{
                              padding:
                                "10px 14px",
                            }}
                          >
                            {openOilGroups[
                              oilGroup
                            ] && (
                              <div
                                style={{
                                  display: "flex",
                                  flexDirection:
                                    "column",
                                  gap: theme.spacing.md,
                                  paddingTop:
                                    "10px",
                                }}
                              >
                                {oilItems.map(
                                  renderProductRow
                                )}
                              </div>
                            )}
                          </AccordionGroup>
                        </div>
                      )
                    )}

                  {/* Normal Products */}
                  {groupName !== "container" &&
                    groupName !== "oil" && (
                      <div
                        style={{
                          display: "flex",
                          flexDirection:
                            "column",
                          gap: theme.spacing.md,
                          paddingTop: "10px",
                        }}
                      >
                        {items.map(
                          renderProductRow
                        )}
                      </div>
                    )}
                </>
              )}
            </AccordionGroup>
          )
        )}
      </div>
    </SectionCard>
  );
}