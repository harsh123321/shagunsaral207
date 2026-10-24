"use server";

import prisma from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { revalidatePath } from "next/cache";

/**
 * Section 11: Import & Export Module
 * Provides template downloads, transactional batch imports, row validation,
 * duplicate detection, and structured CSV exports.
 */

// Sample CSV templates for supported types
export const CSV_TEMPLATES: Record<string, { filename: string; headers: string[]; sampleRow: string[] }> = {
  flats: {
    filename: "sample_flats_import.csv",
    headers: ["flatCode", "blockName", "flatNumber", "floor", "occupancyStatus", "ownerName", "ownerPhone", "ownerEmail"],
    sampleRow: ["A-101", "A", "101", "1", "OWNER_OCCUPIED", "Ramesh Patel", "9876543210", "ramesh@example.com"],
  },
  expenses: {
    filename: "sample_expenses_import.csv",
    headers: ["transactionDate", "categoryName", "amountRupees", "vendorName", "paymentMethod", "description", "paymentRef"],
    sampleRow: ["2026-10-15", "Security Services", "25000", "Apex Security Agency", "BANK_TRANSFER", "Monthly security deployment Oct 2026", "TXN98237192"],
  },
  committee: {
    filename: "sample_committee_import.csv",
    headers: ["name", "designation", "flatNumber", "phone", "email", "termStart", "responsibilities"],
    sampleRow: ["Sanjay Sharma", "President", "B-402", "9898012345", "president@shagunsaral.com", "2026-04-01", "Overall administration & AGM coordination"],
  },
  staff: {
    filename: "sample_staff_import.csv",
    headers: ["name", "category", "contactNumber", "status", "shiftSchedule", "responsibilities"],
    sampleRow: ["Kishore Kumar", "Security", "9723456789", "ACTIVE", "Night Shift (8 PM - 8 AM)", "Main gate entrance security & visitor log"],
  },
  vendors: {
    filename: "sample_vendors_import.csv",
    headers: ["name", "category", "contactPerson", "phone", "email", "serviceFrequency", "contractAmountRupees"],
    sampleRow: ["Otis Elevator Co", "Lift Maintenance", "Anil Joshi", "9812345678", "otis.service@otis.com", "Monthly", "18000"],
  },
};

export async function getExportData(entityType: string) {
  const session = await auth();
  if (!session || (session.user.role !== "SUPER_ADMIN" && session.user.role !== "COMMITTEE_MEMBER")) {
    return { error: "Unauthorized. Financial and society exports restricted to committee." };
  }

  try {
    switch (entityType) {
      case "flats": {
        const flats = await prisma.flat.findMany({
          include: { block: true },
          orderBy: [{ block: { name: "asc" } }, { flatNumber: "asc" }],
        });
        const rows = flats.map((f) => ({
          flatCode: f.flatCode,
          block: f.block.name,
          flatNumber: f.flatNumber,
          floor: f.floor ?? "-",
          occupancyStatus: f.occupancyStatus,
          ownerName: f.ownerName || "-",
          ownerPhone: f.ownerPhone || "-",
          ownerEmail: f.ownerEmail || "-",
          tenantName: f.tenantName || "-",
          tenantPhone: f.tenantPhone || "-",
        }));
        return { success: true, filename: "shagun_saral_flats_export.json", data: rows };
      }

      case "expenses": {
        const expenses = await prisma.expense.findMany({
          include: { category: true, creator: true, approver: true },
          orderBy: { transactionDate: "desc" },
        });
        const rows = expenses.map((e) => ({
          transactionId: e.transactionId,
          date: e.transactionDate.toISOString().split("T")[0],
          category: e.category.name,
          amountRupees: e.amount / 100,
          vendor: e.vendorName || "-",
          paymentMethod: e.paymentMethod || "-",
          paymentRef: e.paymentRef || "-",
          status: e.status,
          description: e.description,
          createdBy: e.creator?.name || "-",
          approvedBy: e.approver?.name || "-",
        }));
        return { success: true, filename: "shagun_saral_expenses_export.json", data: rows };
      }

      case "maintenance_bills": {
        const bills = await prisma.maintenanceBill.findMany({
          include: { flat: true },
          orderBy: [{ billingPeriod: "desc" }, { flat: { flatCode: "asc" } }],
        });
        const rows = bills.map((b) => ({
          billNumber: b.billNumber,
          flatCode: b.flat.flatCode,
          billingPeriod: b.billingPeriod,
          currentChargeRupees: b.currentCharge / 100,
          adjustmentsRupees: b.adjustments / 100,
          totalDueRupees: b.totalDue / 100,
          totalPaidRupees: b.totalPaid / 100,
          closingBalanceRupees: b.closingBalance / 100,
          status: b.paymentStatus,
          dueDate: b.dueDate.toISOString().split("T")[0],
        }));
        return { success: true, filename: "shagun_saral_maintenance_bills.json", data: rows };
      }

      case "payments": {
        const payments = await prisma.payment.findMany({
          include: { recorder: true },
          orderBy: { paymentDate: "desc" },
        });
        const rows = payments.map((p) => ({
          receiptNumber: p.receiptNumber,
          flatId: p.flatId,
          amountRupees: p.amount / 100,
          paymentDate: p.paymentDate.toISOString().split("T")[0],
          paymentMethod: p.paymentMethod,
          transactionRef: p.transactionRef || "-",
          isReversed: p.isReversed,
          recordedBy: p.recorder?.name || "-",
        }));
        return { success: true, filename: "shagun_saral_payments_export.json", data: rows };
      }

      default:
        return { error: `Unsupported export type: ${entityType}` };
    }
  } catch (error: any) {
    console.error("Export error:", error);
    return { error: error.message || "Failed to generate export." };
  }
}

/**
 * Validate and commit imported CSV records
 */
export async function commitImportBatch(entityType: string, rows: Record<string, string>[]) {
  const session = await auth();
  if (!session || (session.user.role !== "SUPER_ADMIN" && session.user.role !== "COMMITTEE_MEMBER")) {
    return { error: "Unauthorized. Committee permissions required." };
  }

  if (!rows || rows.length === 0) {
    return { error: "No records found in import payload." };
  }

  let importedCount = 0;
  let skippedCount = 0;
  const errors: { row: number; error: string }[] = [];

  try {
    await prisma.$transaction(async (tx) => {
      for (let i = 0; i < rows.length; i++) {
        const row = rows[i];
        const rowNum = i + 1;

        switch (entityType) {
          case "flats": {
            const flatCode = row.flatCode?.trim();
            const blockName = row.blockName?.trim();
            const flatNumber = parseInt(row.flatNumber);

            if (!flatCode || !blockName || isNaN(flatNumber)) {
              errors.push({ row: rowNum, error: "Missing required flatCode, blockName, or flatNumber." });
              skippedCount++;
              continue;
            }

            // Find or create block
            let block = await tx.block.findUnique({ where: { name: blockName } });
            if (!block) {
              block = await tx.block.create({
                data: { name: blockName, totalFloors: 10, totalFlats: 48 },
              });
            }

            // Check duplicate
            const existing = await tx.flat.findUnique({ where: { flatCode } });
            if (existing) {
              // Update details rather than duplicating
              await tx.flat.update({
                where: { id: existing.id },
                data: {
                  ownerName: row.ownerName || existing.ownerName,
                  ownerPhone: row.ownerPhone || existing.ownerPhone,
                  ownerEmail: row.ownerEmail || existing.ownerEmail,
                },
              });
              skippedCount++;
            } else {
              await tx.flat.create({
                data: {
                  flatCode,
                  blockId: block.id,
                  flatNumber,
                  floor: row.floor ? parseInt(row.floor) : null,
                  occupancyStatus: (row.occupancyStatus as any) || "VACANT",
                  ownerName: row.ownerName || null,
                  ownerPhone: row.ownerPhone || null,
                  ownerEmail: row.ownerEmail || null,
                },
              });
              importedCount++;
            }
            break;
          }

          case "committee": {
            const name = row.name?.trim();
            const designation = row.designation?.trim();
            const phone = row.phone?.trim();

            if (!name || !designation || !phone) {
              errors.push({ row: rowNum, error: "Name, designation, and phone are mandatory." });
              skippedCount++;
              continue;
            }

            await tx.committeeMember.create({
              data: {
                name,
                designation,
                phone,
                flatNumber: row.flatNumber || null,
                email: row.email || null,
                responsibilities: row.responsibilities || null,
                termStart: row.termStart ? new Date(row.termStart) : new Date(),
                createdById: session.user.id,
              },
            });
            importedCount++;
            break;
          }

          case "staff": {
            const name = row.name?.trim();
            const category = row.category?.trim();
            const contactNumber = row.contactNumber?.trim();

            if (!name || !category || !contactNumber) {
              errors.push({ row: rowNum, error: "Name, category, and contactNumber are mandatory." });
              skippedCount++;
              continue;
            }

            await tx.staffMember.create({
              data: {
                name,
                category,
                contactNumber,
                status: row.status || "ACTIVE",
                shiftSchedule: row.shiftSchedule || null,
                responsibilities: row.responsibilities || null,
              },
            });
            importedCount++;
            break;
          }

          case "vendors": {
            const name = row.name?.trim();
            const category = row.category?.trim();
            const phone = row.phone?.trim();

            if (!name || !category || !phone) {
              errors.push({ row: rowNum, error: "Name, category, and phone are mandatory." });
              skippedCount++;
              continue;
            }

            const amountRupees = parseFloat(row.contractAmountRupees || "0");
            await tx.vendorAgency.create({
              data: {
                name,
                category,
                phone,
                contactPerson: row.contactPerson || null,
                email: row.email || null,
                serviceFrequency: row.serviceFrequency || null,
                contractAmountPaise: !isNaN(amountRupees) && amountRupees > 0 ? Math.round(amountRupees * 100) : null,
              },
            });
            importedCount++;
            break;
          }

          default:
            errors.push({ row: rowNum, error: `Unsupported import type: ${entityType}` });
            skippedCount++;
        }
      }

      // Log import activity
      await tx.auditLog.create({
        data: {
          actorId: session.user.id,
          action: "CREATE",
          entityType: `ImportBatch_${entityType}`,
          newValue: JSON.stringify({ importedCount, skippedCount, totalProcessed: rows.length }),
          reason: `Batch import executed for ${entityType}: ${importedCount} imported, ${skippedCount} skipped.`,
        },
      });
    });

    revalidatePath("/dashboard");
    revalidatePath("/dashboard/maintenance");
    revalidatePath("/dashboard/committee");
    revalidatePath("/dashboard/staff");
    revalidatePath("/dashboard/vendors");

    return {
      success: true,
      message: `Batch import completed: ${importedCount} imported, ${skippedCount} skipped.`,
      importedCount,
      skippedCount,
      errors,
    };
  } catch (error: any) {
    console.error("Batch import error:", error);
    return { error: error.message || "Failed to commit import batch." };
  }
}
