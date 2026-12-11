import fs from 'fs/promises'
import path from 'path'
import Link from 'next/link'
import matter from 'gray-matter'
import { MDXRemote } from 'next-mdx-remote/rsc'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import Header from '@/components/Header'
import Footer from '@/components/Footer'
import { PostDetail } from '@jji/ui'
import { posts, getPostBySlug, getAllPostSlugs } from '../data/blog-content'

export function generateStaticParams() {
  return getAllPostSlugs()
}

export async function generateMetadata({ params }: { params: { slug: string } }): Promise<Metadata> {
  const post = getPostBySlug(params.slug)
  if (!post) return { title: 'Blog Not Found | JJI-NE' }

  const url = `https://ne.jji.kr/blog/${post.slug}`
  const description = post.excerpt?.trim() || post.title
  const ogImage = post.thumbnail
    ? (post.thumbnail.startsWith('http') ? post.thumbnail : `https://ne.jji.kr${post.thumbnail}`)
    : undefined

  return {
    title: `${post.title} | JJI-NE`,
    description,
    alternates: { canonical: url },
    openGraph: { title: post.title, description, url, type: 'article', images: ogImage ? [{ url: ogImage }] : undefined },
    twitter: { card: ogImage ? 'summary_large_image' : 'summary', title: post.title, description, images: ogImage ? [ogImage] : undefined },
  }
}

export default async function BlogDetailPage({ params }: { params: { slug: string } }) {
  const post = getPostBySlug(params.slug)
  if (!post) notFound()

  let content = ''
  try {
    const file = await fs.readFile(path.join(process.cwd(), 'content/blog', `${post.slug}.mdx`), 'utf8')
    content = matter(file).content
  } catch {
    // 파일 없음 → 안내 화면
  }

  if (!content) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100vh' }}>
        <Header />
        <main style={{ flex: 1, paddingTop: 'var(--header-h)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '70vh', textAlign: 'center', padding: 'var(--header-h) var(--px) 0' }}>
          <h2 style={{ fontSize: '24px', fontWeight: 800, letterSpacing: '-0.04em', marginBottom: '12px' }}>
            앗! 아직 파일이 없어요.
          </h2>
          <p style={{ color: 'var(--gray-400)', fontSize: '15px', lineHeight: 1.6, marginBottom: '32px' }}>
            열심히 작성 중이거나 경로가 잘못된 것 같아요.<br />
            <code style={{ fontSize: '12px', background: 'var(--gray-100)', padding: '4px 8px', borderRadius: '6px', marginTop: '12px', display: 'inline-block', color: 'var(--gray-600)' }}>
              content/blog/{post.slug}.mdx
            </code>
          </p>
          <Link href="/blog" style={{ display: 'inline-block', padding: '12px 24px', background: 'var(--black)', color: '#fff', borderRadius: '100px', fontSize: '14px', fontWeight: 600 }}>
            목록으로 돌아가기
          </Link>
        </main>
        <Footer />
      </div>
    )
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100vh' }}>
      <Header />
      <main style={{ flex: 1 }}>
        {/* 공통 상세 컴포넌트 (@jji/ui) — space-frontend Log/Life와 동일 */}
        <PostDetail
          post={post}
          posts={posts}
          basePath="/blog"
          hero="cover"
          showDate={false}
          labels={{ toc: '목차' }}
          backLink={{ href: '/blog', label: '← 목록으로' }}
        >
          <MDXRemote source={content} />
        </PostDetail>
      </main>
      <Footer />
    </div>
  )
}
