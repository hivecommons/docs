import { normalizePageMap } from 'nextra/page-map'
import fs from 'fs'
import path from 'path'
import { PROJECTS, type ProjectId } from '@/config/versions'
import {
  DOCS_ROUTE_BASE,
  deriveNavTree,
  getNavStructure,
  isGeneralSectionFile,
  projectRouteBase,
  type NavTreeNode,
} from './nav-structures'

// The NAV_STRUCTURE_* tables and the route derivation applied to them (slug
// rules, folder ancestry, general-section mapping) live in ./nav-structures,
// a nextra-free module the internal-link checker imports too, so the checker
// validates links against the same route model the site serves instead of a
// source-text re-parse of it (hivecommons/docs#1065).
export { isGeneralSectionFile, getProjectNavStructure } from './nav-structures'

// Local docs path - docs are now in this repository
export const docsContentPath = path.join(process.cwd(), 'docs', 'content')
export const basePath = DOCS_ROUTE_BASE

// Get content path for a project (from its PROJECTS entry)
export function getContentPath(projectId: ProjectId): string {
  return path.join(process.cwd(), PROJECTS[projectId].contentPath)
}

// Get base path for a project (from its PROJECTS entry)
export function getBasePath(projectId: ProjectId): string {
  return projectRouteBase(projectId)
}

// Strong types for page-map nodes
type MdxPageNode = { kind: 'MdxPage'; name: string; route: string }
type FolderNode = { kind: 'Folder'; name: string; route: string; children: PageMapNode[]; theme?: { collapsed?: boolean } }
type MetaNode = { kind: 'Meta'; data: Record<string, string> }
type PageMapNode = MdxPageNode | FolderNode | MetaNode

// Recursively get all markdown files from the local docs directory
function getAllDocFiles(dir: string, baseDir: string = dir): string[] {
  const files: string[] = []

  if (!fs.existsSync(dir)) {
    return files
  }

  const entries = fs.readdirSync(dir, { withFileTypes: true })

  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name)
    const relativePath = path.relative(baseDir, fullPath)

    if (entry.isDirectory()) {
      // Skip hidden directories and node_modules
      if (!entry.name.startsWith('.') && entry.name !== 'node_modules') {
        files.push(...getAllDocFiles(fullPath, baseDir))
      }
    } else if (entry.isFile() && (entry.name.endsWith('.md') || entry.name.endsWith('.mdx'))) {
      // Normalize to forward slashes for cross-platform consistency
      files.push(relativePath.replace(/\\/g, '/'))
    }
  }

  return files
}

export function buildPageMap(projectId: ProjectId = 'hive') {
  const contentPath = getContentPath(projectId)
  const projectBasePath = getBasePath(projectId)
  const navStructure = getNavStructure(projectId)

  // Project files plus the shared general-section files from docs/content/.
  const allDocFiles = [
    ...getAllDocFiles(contentPath),
    ...getAllDocFiles(docsContentPath).filter(isGeneralSectionFile),
  ]
  const processedFiles = new Set<string>()
  const routeMap: Record<string, string> = {}
  const _pageMap: PageMapNode[] = []

  // Map the derived nav tree onto page-map nodes, keeping only entries whose
  // file exists (a nav path nobody syncs or commits disappears from the
  // sidebar rather than 404ing) and folders that still have a page below
  // them. Route derivation itself (slugs, ancestry, general-section base)
  // happens once in nav-structures.ts.
  function fromNavTree(nodes: NavTreeNode[]): PageMapNode[] {
    const nodesOut: PageMapNode[] = []
    const meta: Record<string, string> = {}

    for (const node of nodes) {
      const routeBase = node.isGeneralSection ? basePath : projectBasePath
      if (node.file !== undefined) {
        if (allDocFiles.includes(node.file)) {
          processedFiles.add(node.file)
          routeMap[node.path] = node.file
          nodesOut.push({ kind: 'MdxPage', name: node.title, route: `/${routeBase}/${node.path}` })
          meta[node.title] = node.title
        }
      } else {
        const children = fromNavTree(node.children)
        if (children.length > 0) {
          nodesOut.push({
            kind: 'Folder',
            name: node.title,
            route: `/${routeBase}/${node.path}`,
            children
          })
          meta[node.title] = node.title
        }
      }
    }

    if (Object.keys(meta).length > 0) {
      nodesOut.unshift({ kind: 'Meta', data: meta })
    }

    return nodesOut
  }

  // Build navigation from navStructure (project-specific)
  for (const section of deriveNavTree(navStructure)) {
    const children = fromNavTree(section.children)

    if (children.length > 0) {
      const folderNode: FolderNode = {
        kind: 'Folder',
        name: section.title,
        route: `/${section.isGeneralSection ? basePath : projectBasePath}/${section.path}`,
        children
      }

      // Set theme for first category to be expanded
      if (section.title === 'Welcome' || section.title === 'Overview') {
        folderNode.theme = { collapsed: false }
      }

      _pageMap.push(folderNode)
    }
  }

  // Add top-level meta - only categories that produced a folder, since
  // normalizePageMap rejects meta keys that point at a missing page.
  const meta: Record<string, string> = {}
  for (const node of _pageMap) {
    if (node.kind === 'Folder') meta[node.name] = node.name
  }
  _pageMap.unshift({ kind: 'Meta', data: meta })

  // Populate routeMap with all files for fallback resolution (needed for link rewriting)
  for (const fp of allDocFiles) {
    const noExt = fp.replace(/\.(md|mdx)$/i, '')
    if (!routeMap[noExt]) {
      routeMap[noExt] = fp
    }
  }

  const pageMap = normalizePageMap(_pageMap)

  return { pageMap, routeMap, filePaths: allDocFiles, contentPath }
}

// Nav routes whose page is published at a different canonical URL. The
// integrations page is linked at /docs/hive/integrations (#552, llms.txt).
export const CANONICAL_ROUTE_OVERRIDES = new Map<string, string>([
  ['/docs/hive/overview/supported-agents-inference-engines', '/docs/hive/integrations'],
])

type RouteNode = { route?: string; children?: RouteNode[] }

/**
 * The one URL a source file is published at: the first navigation route that
 * resolves to it (the URL sitemap.ts lists), after CANONICAL_ROUTE_OVERRIDES.
 * Undefined when the navigation does not link the file.
 */
export function canonicalRouteForFile(projectId: ProjectId, file: string): string | undefined {
  const { pageMap, routeMap } = buildPageMap(projectId)
  const projectPrefix = `/${getBasePath(projectId)}/`

  function find(nodes: RouteNode[]): string | undefined {
    for (const node of nodes) {
      if (node.children) {
        const found = find(node.children)
        if (found) return found
      } else if (node.route?.startsWith('/docs/')) {
        const key = node.route.slice(node.route.startsWith(projectPrefix) ? projectPrefix.length : '/docs/'.length)
        if (routeMap[key] === file) return CANONICAL_ROUTE_OVERRIDES.get(node.route) ?? node.route
      }
    }
    return undefined
  }

  return find(pageMap as RouteNode[])
}

// For backwards compatibility, export a function that doesn't need branch parameter
export async function buildPageMapForBranch() {
  return buildPageMap()
}
